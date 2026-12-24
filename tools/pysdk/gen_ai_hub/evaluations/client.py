"""EvaluationClient: sets up the object store, starts evaluations and lists what can be used in them."""
import os
import time

from ai_api_client_sdk.exception import AIAPIBaseException, AIAPINotFoundException
from ai_core_sdk import config as credentials
from ai_core_sdk.ai_core_v2_client import AICoreV2Client
from ai_core_sdk.models import Status
from gen_ai_hub.evaluations.constants import DEFAULT_SECRET, INPUT_SECRET, SCENARIO
from gen_ai_hub.evaluations.exceptions import ErrorCode, EvaluationError
from gen_ai_hub.evaluations.helpers.collector import ValidationCollector
from gen_ai_hub.evaluations.helpers.jobs import Job
from gen_ai_hub.evaluations.helpers.logging import get_logger
from gen_ai_hub.evaluations.helpers.s3_file_client import S3FileClient, load_boto3
from gen_ai_hub.evaluations.models import EvaluationConfig, EvaluationRun
from gen_ai_hub.proxy.gen_ai_hub_proxy import GenAIHubProxyClient

log = get_logger(__name__)
ORCHESTRATION = "orchestration"
BUCKET, PREFIX, REGION = "storage.ai.sap.com/bucket", "storage.ai.sap.com/pathPrefix", "serving.kubeflow.org/s3-region"


def _env(*names):
    """The first of these environment variables that has a value."""
    return next((os.environ[n] for n in names if os.environ.get(n)), None)


class EvaluationClient:
    """Runs evaluations in SAP AI Core.

    Parameters
    ----------
    base_url, auth_url, client_id, client_secret : str
        From the service key of SAP AI Core.
    resource_group : str
        Where the evaluations run.
    aws_access_key_id, aws_secret_access_key : str
        Access to the S3 bucket for the datasets and the results.
    orchestration_url : str, optional
        The URL of an orchestration deployment. Without it, a running one of the resource group is used.

    EvaluationClient.from_env() takes these values from the environment."""

    def __init__(self, base_url: str, auth_url: str, client_id: str, client_secret: str, resource_group: str = "default",
                 aws_access_key_id: str | None = None, aws_secret_access_key: str | None = None, orchestration_url: str | None = None):
        self.ai_core_client = AICoreV2Client(base_url, auth_url, client_id, client_secret, resource_group=resource_group)
        self.base_url = self.ai_core_client.base_url
        self.resource_group = resource_group or "default"
        self.aws_access_key_id, self.aws_secret_access_key = aws_access_key_id, aws_secret_access_key
        self.orchestration_url = orchestration_url
        self.proxy_client = GenAIHubProxyClient(ai_core_client=self.ai_core_client, resource_group=self.resource_group)
        self._models = self._metrics = None

    @classmethod
    def from_env(cls, profile_name: str | None = None, **values) -> "EvaluationClient":
        """The credentials come from the variables AICORE_… (or the configuration file of the SDK), the access to the bucket from
        AICORE_AWS_ACCESS_KEY_ID and AICORE_AWS_SECRET_ACCESS_KEY. A keyword argument wins over the environment."""
        found = credentials.resolve(profile_name, **{k: values.pop(k, None) for k in credentials.KEYS})
        found["aws_access_key_id"] = _env("AICORE_AWS_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID", "aws_access_key_id")
        found["aws_secret_access_key"] = _env("AICORE_AWS_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "aws_secret_access_key")
        found["orchestration_url"] = _env("AICORE_ORCHESTRATION_URL", "ORCHESTRATION_URL")
        return cls(**{**found, **values})

    # ---------- once: the object store ----------
    def setup(self, default_secret_body: dict | None = None, input_secret_body: dict | None = None, replace_existing: bool = False) -> dict:
        """Creates the two object store secrets that evaluations need, and finds the orchestration deployment.

        default_secret_body: the bucket for the results. This secret is always called "default".
        input_secret_body: the bucket for the datasets, called "sdk-data".
        replace_existing: change a secret that is there already. Otherwise it stays as it is.
        An empty "data" is filled with the AWS keys of this client."""
        done = {}
        for key, body, name in (("default_secret", default_secret_body, DEFAULT_SECRET), ("input_secret", input_secret_body, INPUT_SECRET)):
            if not body:
                continue
            if body.get("name", name) != name:
                raise EvaluationError(ErrorCode.INVALID_OBJECT_STORE_SECRET_ERROR, f"{key}_body must have the name {name!r}, not {body['name']!r}.")
            done[key] = self.create_or_update_object_store_secret({**body, "name": name}, replace_existing)
        done["orchestration_deployment_url"] = self.resolve_orchestration_deployment_url()
        return done

    def create_or_update_object_store_secret(self, body: dict, replace_existing: bool = False) -> dict:
        self.validate_secret_type(body.get("type"))
        missing = [k for k in ("name", "bucket", "endpoint", "region") if not body.get(k)]
        if missing:
            raise EvaluationError(ErrorCode.INVALID_OBJECT_STORE_SECRET_ERROR, f"The body of the object store secret has no {', '.join(missing)}.")
        data = {"AWS_ACCESS_KEY_ID": self.aws_access_key_id, "AWS_SECRET_ACCESS_KEY": self.aws_secret_access_key, **(body.get("data") or {})}
        if not all(data.values()):
            raise EvaluationError(ErrorCode.INVALID_OBJECT_STORE_SECRET_ERROR, "The AWS access key and its secret are missing. Set AICORE_AWS_ACCESS_KEY_ID and "
                                  "AICORE_AWS_SECRET_ACCESS_KEY, or give aws_access_key_id and aws_secret_access_key to the client.")
        secrets, name = self.ai_core_client.object_store_secrets, body["name"]
        values = {"type": body["type"], "bucket": body["bucket"], "endpoint": body["endpoint"], "region": body["region"], "data": data,
                  "path_prefix": body.get("pathPrefix", ""), "usehttps": body.get("usehttps"), "verifyssl": body.get("verifyssl"), "resource_group": self.resource_group}
        try:
            secrets.get(name, resource_group=self.resource_group)
        except AIAPINotFoundException:
            answer = secrets.create(name, **values)
        else:
            if not replace_existing:
                return {"name": name, "message": "The secret is there already and was not changed (replace_existing=False)."}
            answer = secrets.modify(name, **values)
        log.info("Object store secret %s: %s", name, answer.message)
        return {"name": name, "message": answer.message}

    @staticmethod
    def validate_secret_type(secret_type):
        if str(secret_type).upper() != "S3":
            raise EvaluationError(ErrorCode.INVALID_OBJECT_STORE_SECRET_ERROR, f"The type of the object store secret must be S3, not {secret_type!r}.")

    def resolve_orchestration_deployment_url(self) -> str:
        """The deployment that answers the prompts and calls the judge models: orchestration_url, or a running one of the resource group.
        When there is none, one is created."""
        deployments = self.ai_core_client.deployment
        if self.orchestration_url:
            url = self.orchestration_url.rstrip("/")
            running = [d.deployment_url for d in deployments.query(scenario_id=ORCHESTRATION, status=Status.RUNNING, resource_group=self.resource_group).resources]
            if url not in running:
                raise EvaluationError(ErrorCode.ORCHESTRATION_URL_VALIDATION_ERROR, f"{url} is no running orchestration deployment of the resource group {self.resource_group}.")
            return url
        running = deployments.query(scenario_id=ORCHESTRATION, status=Status.RUNNING, resource_group=self.resource_group).resources
        self.orchestration_url = running[0].deployment_url if running else self._deploy_orchestration()
        return self.orchestration_url

    def _deploy_orchestration(self, timeout=600):
        core, group = self.ai_core_client, self.resource_group
        made = core.configuration.create(name="sdk-orchestration", scenario_id=ORCHESTRATION, executable_id=ORCHESTRATION, resource_group=group)
        started = core.deployment.create(configuration_id=made.id, resource_group=group)
        log.info("The resource group %s has no orchestration deployment. Waiting for a new one, %s", group, started.id)
        end = time.monotonic() + timeout
        while True:
            now = core.deployment.get(started.id, resource_group=group)
            if now.status is Status.RUNNING:
                return now.deployment_url
            if now.status is Status.DEAD or time.monotonic() > end:
                raise EvaluationError(ErrorCode.INVALID_DEPLOYMENT_STATUS, f"The orchestration deployment {started.id} is {now.status.value}.")
            time.sleep(5)

    # ---------- what can be used ----------
    def list_available_models(self) -> list:
        """The chat models of the orchestration service: [{"model": name, "versions": […], …}]"""
        if self._models is None:
            found = self.ai_core_client.rest_client.get("/lm/scenarios/foundation-models/models", resource_group=self.resource_group)["resources"]
            self._models = [m for m in found if any("chat" in (v.get("orchestrationCapabilities") or []) for v in m["versions"])]
        return self._models

    def get_system_supported_metrics(self) -> list:
        """The metrics that SAP defines: [{"id": …, "name": …, "description": …, …}]"""
        return [m for m in self._all_metrics() if m["managedBy"] == "system" and m["scenario"] == SCENARIO]

    def _all_metrics(self):
        if self._metrics is None:
            self._metrics = self.ai_core_client.rest_client.get("/lm/evaluationMetrics", resource_group=self.resource_group)["resources"]
        return self._metrics

    def _metric(self, ref):
        """The metric of a MetricRef, or None. A custom metric may be new: then the list is read again."""
        def fits(m):
            if ref.id:
                return m["id"] == ref.id
            return m["name"] == ref.name and m["scenario"] == (ref.scenario or SCENARIO) and ref.version in (None, m["version"])
        for _ in range(2):
            found = [m for m in self._all_metrics() if fits(m)]
            if found:
                return found[-1]
            self._metrics = None
        return None

    def _registered(self, reference):
        """A configuration of the orchestration registry by its ID, by scenario/name:version or by its name."""
        path = "/registry/v2/orchestrationConfigs"
        send = self.ai_core_client.rest_client.get
        try:
            return send(f"{path}/{reference}", resource_group=self.resource_group)
        except AIAPIBaseException:
            entries = send(path, resource_group=self.resource_group)["resources"]
        return next((e for e in reversed(entries) if reference in (e["name"], f"{e['name']}:{e['version']}", f"{e['scenario']}/{e['name']}:{e['version']}")), None)

    # ---------- files ----------
    def _bucket(self, secret):
        try:
            return self.ai_core_client.object_store_secrets.get(secret, resource_group=self.resource_group).to_dict()["metadata"]
        except AIAPINotFoundException as e:
            code = ErrorCode.MISSING_DEFAULT_OBJECT_STORE_SECRET_ERROR if secret == DEFAULT_SECRET else ErrorCode.GET_OBJECT_STORE_SECRET_ERROR
            raise EvaluationError(code, f"The resource group {self.resource_group} has no object store secret {secret!r}. client.setup() creates it.") from e

    def _files(self, secret):
        """(S3FileClient, path prefix) of an object store secret"""
        meta = self._bucket(secret)
        if not self.aws_access_key_id or not self.aws_secret_access_key:
            raise EvaluationError(ErrorCode.INVALID_S3_CLIENT_ERROR, "The AWS access key and its secret are missing.")
        return S3FileClient(meta[BUCKET], self.aws_access_key_id, self.aws_secret_access_key, meta.get(REGION) or None), (meta.get(PREFIX) or "").strip("/")

    def _artifact_files(self, artifact_id):
        """(S3FileClient, folder) of an artifact"""
        try:
            url = self.ai_core_client.artifact.get(artifact_id, resource_group=self.resource_group).url
        except AIAPINotFoundException as e:
            raise EvaluationError(ErrorCode.INVALID_ARTIFACT_URL_ERROR, f"there is no artifact {artifact_id} in the resource group {self.resource_group}.") from e
        secret, _, folder = url.removeprefix("ai://").partition("/")
        files, prefix = self._files(secret)
        return files, "/".join(x for x in (prefix, folder.strip("/")) if x)

    # ---------- evaluations ----------
    def evaluate(self, evaluation_configs: "list[EvaluationConfig]") -> "list[EvaluationRun]":
        """Checks all configurations, uploads their datasets and starts one job for each. Nothing starts when one of them has a problem."""
        configs = [evaluation_configs] if isinstance(evaluation_configs, EvaluationConfig) else list(evaluation_configs)
        if not configs:
            raise ValueError("evaluate() needs at least one EvaluationConfig")
        jobs = [Job(self, config, number) for number, config in enumerate(configs, 1)]
        problems = ValidationCollector()
        for job in jobs:
            job.check(problems)
        problems.raise_if_errors()
        load_boto3()
        self._bucket(DEFAULT_SECRET)
        url, artifacts = self.resolve_orchestration_deployment_url(), {}
        return [job.start(url, artifacts) for job in jobs]
