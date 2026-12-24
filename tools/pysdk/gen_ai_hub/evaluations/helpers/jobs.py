"""From an EvaluationConfig to an execution in SAP AI Core: first the checks, then the upload, the configuration and the start."""
import json
import os
import re
import uuid

from ai_api_client_sdk.exception import AIAPIBaseException
from ai_api_client_sdk.models.artifact import Artifact
from ai_api_client_sdk.models.input_artifact_binding import InputArtifactBinding
from ai_api_client_sdk.models.parameter_binding import ParameterBinding
from gen_ai_hub.evaluations.constants import DATASET_KEY, EXECUTABLE, FILE_TYPES, INPUT_SECRET, NEEDS, SCENARIO
from gen_ai_hub.evaluations.exceptions import ErrorCode, EvaluationError
from gen_ai_hub.evaluations.models import ArtifactSource, Dataset, EvaluationConfig, EvaluationRun, MetricConfig
from gen_ai_hub.orchestration_v2.models.config import ModuleConfig, OrchestrationConfig
from gen_ai_hub.orchestration_v2.models.template import PromptTemplatingModuleConfig, Template
from gen_ai_hub.orchestration_v2.models.template_ref import TemplateRef
from gen_ai_hub.prompt_registry import OrchestrationConfigClient, PromptTemplateClient
from .logging import get_logger
from .s3_file_client import parse_rows

log = get_logger(__name__)
VARIABLE = re.compile(r"\{\{\s*\?\s*([\w-]+)\s*\}\}")


def _listed(names):
    return ", ".join(str(n) for n in names) or "none"


class Job:
    def __init__(self, client, config, number):
        if not isinstance(config, EvaluationConfig):
            raise TypeError(f"evaluate() expects a list of EvaluationConfig objects, entry {number} is of the type {type(config).__name__}")
        self.client, self.config, self.number = client, config, number
        self.name = f"sdk-eval-{uuid.uuid4().hex[:8]}"
        self.variables, self.columns, self.metrics = [], [], []
        self.registry_id = self.template_id = None

    # ---------- checks: every problem goes to the collector ----------
    def check(self, problems):
        def add(code, message):
            problems.add_error(ErrorCode[code], f"Configuration {self.number}: {message}")
        self._check_subject(add)
        self._check_dataset(add)
        self._check_variables(add)
        self._check_metrics(add)

    def _check_subject(self, add):
        c = self.config
        if c.orchestration_registry_reference:
            if c.llm or c.template:
                return add("INVALID_PARAMETER_VALUE_ERROR", "use either llm with template, or orchestration_registry_reference, not both.")
            entry = self.client._registered(str(c.orchestration_registry_reference))
            if not entry:
                return add("INVALID_ORCHESTRATION_CONFIG_ERROR", f"the orchestration registry has no configuration {c.orchestration_registry_reference!r}. "
                           "Use its ID, its name or scenario/name:version.")
            self.registry_id = entry["id"]
            modules = (entry.get("spec") or {}).get("modules") or {}
            modules = modules[0] if isinstance(modules, list) else modules
            grounding = ((modules.get("grounding") or {}).get("config") or {}).get("placeholders") or {}
            prompt = (modules.get("prompt_templating") or {}).get("prompt") or {}
            found = [v for v in self._names(prompt) if v != grounding.get("output")] + list(grounding.get("input") or [])
            self.variables = list(dict.fromkeys(found))
            return None
        if not c.llm or not c.template:
            return add("INVALID_PARAMETER_VALUE_ERROR", "set llm and template, or orchestration_registry_reference.")
        models = [m["model"] for m in self.client.list_available_models()]
        if c.llm.name not in models:
            add("MODEL_NOT_ALLOWED_ERROR", f"the model {c.llm.name!r} is not available. client.list_available_models() lists the models.")
        if isinstance(c.template, TemplateRef):
            return self._check_reference(add)
        messages = getattr(c.template, "template", None)
        if not messages:
            return add("EMPTY_TEMPLATE_LIST_ERROR", "the template has no messages.")
        if not any(m.role == "user" for m in messages):
            add("MISSING_USER_PROMPT_ERROR", "the template needs a message with the role user.")
        self.variables = self._names(c.template.model_dump())
        return None

    def _check_reference(self, add):
        ref = self.config.template.template_ref
        registry = PromptTemplateClient(self.client.proxy_client)
        try:
            if getattr(ref, "id", None):
                entry = registry.get_prompt_template_by_id(ref.id)
            else:
                found = registry.get_prompt_templates(scenario=ref.scenario, name=ref.name, version=ref.version).resources
                entry = found[0] if found else None
        except AIAPIBaseException:
            entry = None
        if entry is None:
            wanted = getattr(ref, "id", None) or f"{ref.scenario}/{ref.name}:{ref.version}"
            return add("PROMPT_TEMPLATE_GET_ERROR", f"the prompt registry has no template {wanted!r}.")
        self.template_id = entry.id
        self.variables = self._names(entry.spec.model_dump())
        return None

    @staticmethod
    def _names(prompt):
        """The variables of a prompt that have no default value."""
        defaults = prompt.get("defaults") or {}
        found = VARIABLE.findall(json.dumps(prompt.get("template") or [], ensure_ascii=False))
        return [v for v in dict.fromkeys(found) if v not in defaults]

    def _check_dataset(self, add):
        data = self.config.dataset_config
        if not isinstance(data, Dataset):
            return add("INVALID_DATASET_DATA_ERROR", 'dataset_config must be a Dataset, for example Dataset("questions.csv").')
        if data.file_type not in FILE_TYPES:
            return add("UNSUPPORTED_FILE_TYPE_ERROR", f"{data.path or 'the dataset'} is no CSV, JSON or JSONL file.")
        try:
            rows = parse_rows(self._text(data), data.file_type)
        except OSError:
            return add("INVALID_FILE_PATH_ERROR", f"there is no file {data.path!r} (current folder: {os.getcwd()}).")
        except EvaluationError as e:
            return add(e.code.name, e.message)
        except ValueError as e:
            return add("INVALID_DATASET_DATA_ERROR", f"{data.path} is no valid {data.file_type.upper()} file: {e}")
        if not rows:
            return add("EMPTY_FILE_DATA_ERROR", f"{data.path} has no rows.")
        self.columns = list(rows[0])
        return None

    def _text(self, data):
        if not isinstance(data.source, ArtifactSource):
            with open(data.path, encoding="utf-8-sig") as f:
                return f.read()
        files, folder = self.client._artifact_files(data.source.artifact_id)
        key = "/".join(x for x in (folder, data.path) if x)
        try:
            return files._read(key)
        except Exception as e:
            raise EvaluationError(ErrorCode.READ_FILE_DATA_FROM_ARTIFACT_ERROR, f"s3://{files.bucket}/{key} cannot be read: {e}") from e

    def _check_variables(self, add):
        mapping = self.config.template_variable_mapping or {}
        if not self.columns:
            return
        for variable in self.variables:
            column = mapping.get(variable, variable)
            if column not in self.columns:
                add("INVALID_PARAMETER_VALUE_ERROR", f"the prompt needs a value for {{{{?{variable}}}}}, but the dataset has no column {column!r}. Its columns: "
                    f"{_listed(self.columns)}. Set template_variable_mapping={{{variable!r}: {self.columns[0]!r}}}.")

    def _check_metrics(self, add):
        if not self.config.metrics:
            return add("EMPTY_METRIC_ERROR", "at least one metric is needed.")
        for m in self.config.metrics:
            if not isinstance(m, MetricConfig):
                add("METRIC_CONFIG_ERROR", "metrics must be a list of MetricConfig objects.")
                continue
            metric = self.client._metric(m.reference)
            if metric is None:
                add("UNSUPPORTED_METRIC_ERROR", f"there is no metric {m.reference.id or m.reference.name!r}. client.get_system_supported_metrics() lists the system metrics.")
                continue
            self.metrics.append((metric, m.variable_mapping or {}))
            needed = NEEDS.get(metric["name"], ()) if metric["managedBy"] == "system" else ()
            for variable in dict.fromkeys([*needed, *(m.variable_mapping or {})]):
                column = (m.variable_mapping or {}).get(variable, variable)
                if self.columns and column not in self.columns:
                    add("INVALID_METRIC_MAPPING_ERROR", f"the metric {metric['name']} needs a value for {variable!r}, but the dataset has no column {column!r}. "
                        f"Its columns: {_listed(self.columns)}. Set variable_mapping={{{variable!r}: <column>}}.")
        return None

    # ---------- the start ----------
    def start(self, orchestration_url, artifacts):
        """artifacts: the uploads of this call, so that the same file is not uploaded twice."""
        core, group = self.client.ai_core_client, self.client.resource_group
        parameters = {
            "orchestrationDeploymentURL": orchestration_url,
            "testDataset": json.dumps({"path": self._place(), "type": self.config.dataset_config.file_type}),
            "metrics": ",".join(m["name"] if m["managedBy"] == "system" else m["id"] for m, _ in self.metrics),
            "variableMapping": json.dumps(self._mapping()),
            "tags": "{}",
            **self._subject(),
        }
        artifact_id = self._artifact(artifacts)
        configuration = self._do("CONFIGURATION_CREATION_FAILURE", core.configuration.create, name=self.name, scenario_id=SCENARIO, executable_id=EXECUTABLE,
                                 parameter_bindings=[ParameterBinding(k, v) for k, v in parameters.items()],
                                 input_artifact_bindings=[InputArtifactBinding(DATASET_KEY, artifact_id)], resource_group=group)
        execution = self._do("EXECUTION_CREATION_FAILURE", core.execution.create, configuration_id=configuration.id, resource_group=group)
        log.info("Evaluation %s started with the configuration %s", execution.id, self.name)
        return EvaluationRun(self.client, execution.id, configuration.id, execution.status.value)

    @staticmethod
    def _do(code, call, **values):
        try:
            return call(**values)
        except AIAPIBaseException as e:
            raise EvaluationError(ErrorCode[code], e.error_message or str(e)) from e

    def _subject(self):
        """What the job tests: a saved configuration, or a saved prompt with a model."""
        if self.registry_id:
            return {"orchestrationRegistryIds": self.registry_id}
        llm, template = self.config.llm, self.config.template
        if llm.params:  # only a configuration can carry the parameters of the model
            prompt = template if isinstance(template, TemplateRef) else Template(**template.model_dump(exclude={"additional_fields"}))
            spec = OrchestrationConfig(modules=ModuleConfig(prompt_templating=PromptTemplatingModuleConfig(prompt=prompt, model=llm)))
            saved = self._do("INVALID_ORCHESTRATION_CONFIG_ERROR", OrchestrationConfigClient(self.client.proxy_client).create_orchestration_config,
                             scenario=SCENARIO, name=self.name, version="1.0.0", spec=spec)
            return {"orchestrationRegistryIds": saved.id}
        if not self.template_id:
            saved = self._do("REGISTER_PROMPT_TEMPLATE_ERROR", PromptTemplateClient(self.client.proxy_client).create_prompt_template,
                             scenario=SCENARIO, name=self.name, version="1.0.0", prompt_template_spec=template)
            self.template_id = saved.id
            log.info("Prompt saved in the registry as %s/%s:1.0.0", SCENARIO, self.name)
        return {"promptTemplate": self.template_id, "models": f"{llm.name}:{llm.version or 'latest'}"}

    def _mapping(self):
        prompt = {f"prompt/{variable}": f"data/{column}" for variable, column in (self.config.template_variable_mapping or {}).items()}
        metrics = {f"{metric['id']}/{variable}": f"data/{column}" for metric, mapping in self.metrics for variable, column in mapping.items()}
        return {**prompt, **metrics}

    def _place(self):
        data = self.config.dataset_config
        return data.path if isinstance(data.source, ArtifactSource) else os.path.basename(data.path)

    def _artifact(self, artifacts):
        """The ID of the artifact with the dataset. A file of this computer is uploaded first."""
        data = self.config.dataset_config
        if isinstance(data.source, ArtifactSource):
            return data.source.artifact_id
        path = os.path.abspath(data.path)
        if path not in artifacts:
            files, prefix = self.client._files(INPUT_SECRET)
            key = "/".join(x for x in (prefix, self.name, os.path.basename(path)) if x)
            with open(path, "rb") as f:
                files.s3.put_object(Bucket=files.bucket, Key=key, Body=f.read())
            log.info("Uploaded %s to s3://%s/%s", data.path, files.bucket, key)
            made = self._do("ARTIFACT_CREATION_FAILURE", self.client.ai_core_client.artifact.create, name=f"{self.name}-data", kind=Artifact.Kind.OTHER,
                            url=f"ai://{INPUT_SECRET}/{self.name}", scenario_id=SCENARIO, description=f"Dataset {os.path.basename(path)}", resource_group=self.client.resource_group)
            artifacts[path] = made.id
        return artifacts[path]
