"""GenAIHubProxyClient: credentials (ai_core_sdk.config), token, and the RUNNING deployments of the resource group
(foundation models and orchestration) that the native, LangChain and orchestration clients send requests to."""
import json
from urllib.parse import urlencode

import _mybtp
from ai_core_sdk import config as _config
from ai_core_sdk.ai_core_v2_client import AICoreV2Client
from .headers import block_headers


class Deployment:
    def __init__(self, url, deployment_id, model_name=None, model_version=None, config_id=None, config_name=None,
                 scenario_id=None, executable_id=None, created_at=None):
        self.url, self.deployment_id = url, deployment_id
        self.model_name, self.model_version = model_name, model_version
        self.config_id, self.config_name = config_id, config_name
        self.scenario_id, self.executable_id, self.created_at = scenario_id, executable_id, created_at

    @property
    def prediction_url(self):
        return self.url

    def __repr__(self):
        return (f"Deployment(url={self.url!r}, deployment_id={self.deployment_id!r}, model_name={self.model_name!r}, "
                f"config_name={self.config_name!r}, scenario_id={self.scenario_id!r})")


class FoundationalModelScenario:
    """A scenario of your own whose deployments serve a language model."""

    def __init__(self, scenario_id, config_names=None, prediction_url_suffix=None, model_name_parameter="model_name"):
        self.scenario_id, self.prediction_url_suffix, self.model_name_parameter = scenario_id, prediction_url_suffix, model_name_parameter
        self.config_names = [config_names] if isinstance(config_names, str) else config_names


class GenAIHubProxyClient:
    foundational_model_scenarios = []

    def __init__(self, base_url=None, auth_url=None, client_id=None, client_secret=None, resource_group=None,
                 ai_core_client=None, profile=None, **kw):
        if ai_core_client is not None:
            self.ai_core_client = ai_core_client
            self.resource_group = resource_group or ai_core_client.rest_client.resource_group or "default"
        else:
            c = _config.resolve(profile, base_url=base_url, auth_url=auth_url, client_id=client_id,
                                client_secret=client_secret, resource_group=resource_group)
            self.resource_group = c["resource_group"]
            self.ai_core_client = AICoreV2Client(c["base_url"], c["auth_url"], c["client_id"], c["client_secret"],
                                                 resource_group=self.resource_group)
        self._deployments = None
        self._models = None
        self._headers = {}

    @classmethod
    def for_profile(cls, profile=None):
        """A client with the credentials of a profile (AICORE_PROFILE, config_<name>.json)."""
        return cls(profile=profile)

    # auth
    def get_ai_core_token(self):
        return self.ai_core_client.rest_client.get_token()

    @property
    def base_url(self):
        return self.ai_core_client.base_url

    # headers of every request
    def set_headers_addition(self, headers):
        """Headers that this client sends with every request from now on, for example the ones for metering."""
        self._headers = dict(headers or {})

    def get_additional_headers(self):
        return {**self._headers, **block_headers()}

    def get_request_header(self):
        return {**self.get_additional_headers(), "Authorization": self.get_ai_core_token(), "AI-Resource-Group": self.resource_group}

    @property
    def request_header(self):
        return self.get_request_header()

    # models
    @property
    def models(self):
        """The foundation models that SAP AI Core offers, with their versions. They are read once."""
        if self._models is None:
            self._models = self.ai_core_client.model.query(scenario_id="foundation-models", resource_group=self.resource_group).resources
        return self._models

    @classmethod
    def add_foundation_model_scenario(cls, scenario_id, config_names=None, prediction_url_suffix=None, model_name_parameter="model_name"):
        """Deployments of your own scenario count as models, too. The parameter of the configuration gives the name of the model."""
        cls.foundational_model_scenarios.append(FoundationalModelScenario(scenario_id, config_names, prediction_url_suffix, model_name_parameter))

    def _own_model(self, raw):
        for s in self.foundational_model_scenarios:
            if s.scenario_id == raw.get("scenarioId") and (not s.config_names or raw.get("configurationName") in s.config_names):
                bindings = self.ai_core_client.configuration.get(raw["configurationId"], resource_group=self.resource_group)._raw.get("parameterBindings") or []
                return next((b["value"] for b in bindings if b["key"] == s.model_name_parameter), None), s.prediction_url_suffix or ""
        return None, ""

    # deployments
    def get_deployments(self):
        out = []
        for d in self.ai_core_client.deployment.query(resource_group=self.resource_group).resources:
            raw = d._raw
            if raw.get("status") != "RUNNING":
                continue
            model = (((raw.get("details") or {}).get("resources") or {}).get("backendDetails") or {}).get("model") or {}
            own, suffix = (None, "") if model else self._own_model(raw)
            out.append(Deployment((raw.get("deploymentUrl") or "") + suffix, raw.get("id"), model.get("name") or own, model.get("version"),
                                  raw.get("configurationId"), raw.get("configurationName"), raw.get("scenarioId"),
                                  raw.get("executableId"), raw.get("createdAt")))
        return out

    @property
    def deployments(self):
        if self._deployments is None:
            self._deployments = self.get_deployments()
        return self._deployments

    def refresh_deployments(self):
        self._deployments = None
        return self.deployments

    update_deployments = refresh_deployments

    def select_deployment(self, model_name=None, deployment_id=None, config_name=None, config_id=None,
                          scenario_id=None, model_version=None, **kw):
        cands = self.refresh_deployments()
        conds = []
        if deployment_id:
            cands = [d for d in cands if d.deployment_id == deployment_id]
            conds.append(f"deployment_id == {deployment_id}")
        if config_name:
            cands = [d for d in cands if d.config_name == config_name]
            conds.append(f"config_name == {config_name}")
        if config_id:
            cands = [d for d in cands if d.config_id == config_id]
            conds.append(f"config_id == {config_id}")
        if model_name:
            base = model_name.split(":")[0]
            cands = [d for d in cands if d.model_name and (d.model_name == base or d.model_name.split(":")[0] == base)]
            conds.append(f"model_name == {model_name}")
        if model_version and model_version != "latest":
            cands = [d for d in cands if d.model_version == model_version]
            conds.append(f"model_version == {model_version}")
        if scenario_id:
            cands = [d for d in cands if d.scenario_id == scenario_id]
        if not cands:
            raise ValueError("No deployment found with: " + " and ".join(conds or ["any"]) +
                             f" (resource group {self.resource_group}). Deploy the model in SAP AI Launchpad "
                             "(ML Operations > Configurations, scenario foundation-models) or use a resource group that has it.")
        return sorted(cands, key=lambda d: d.created_at or "")[-1]

    def orchestration_deployment(self):
        return self.select_deployment(scenario_id="orchestration")

    # http
    def send(self, method, url, text=None, params=None, headers=None):
        """One request with the token, the resource group and the headers of this client: status (0 = no connection), headers, text."""
        if params:
            url += ("&" if "?" in url else "?") + urlencode(params)
        return _mybtp.http(method, url, {**self.get_request_header(), "Content-Type": "application/json", **(headers or {})}, text, via="python-sdk")

    def request(self, method, url, body=None, params=None):
        r = self.send(method, url, json.dumps(body) if body is not None else None, params)
        if r["status"] == 0:
            raise ConnectionError(r.get("error") or "host not found")
        try:
            js = json.loads(r["text"]) if r.get("text") else {}
        except ValueError:
            js = {"text": r["text"]}
        return r["status"], js

    def post(self, url, body, params=None):
        return self.request("POST", url, body, params)

    def stream(self, url, body, params=None):
        """Like post, for a streamed answer: the status and the list of its events (or the error)."""
        st, js = self.post(url, body, params)
        return st, js if st >= 400 else list(_mybtp.sse(js.get("text")))
