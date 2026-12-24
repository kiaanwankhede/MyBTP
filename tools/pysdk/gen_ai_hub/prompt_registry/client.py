"""Clients of the prompt registry: PromptTemplateClient (prompt templates) and OrchestrationConfigClient (saved orchestration configurations).

Every save of the same scenario, name and version is a new iteration with an ID of its own. The newest one is the head of the version."""
import os
from urllib.parse import quote

from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client
from .models.orchestration_config import (OrchestrationConfigDeleteResponse, OrchestrationConfigGetResponse, OrchestrationConfigListResponse,
                                          OrchestrationConfigPostRequest, OrchestrationConfigPostResponse)
from .models.prompt_template import (PromptTemplateDeleteResponse, PromptTemplateGetResponse, PromptTemplateListResponse, PromptTemplatePostRequest,
                                     PromptTemplatePostResponse, PromptTemplateSubstitutionRequest, PromptTemplateSubstitutionResponse)


class _Registry:
    path = by_name = ""

    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client or get_proxy_client()

    def _send(self, method, path, body=None, params=None):
        return self.proxy_client.ai_core_client.rest_client.request(
            method, path, body, params=params, resource_group=self.proxy_client.resource_group, headers=self.proxy_client.get_additional_headers())

    def _named(self, scenario, name, version, what):
        return self.by_name.format(*(quote(str(x), safe="") for x in (scenario, name, version))) + "/" + what

    def _query(self, scenario, name, version, retrieve):
        return {k: v for k, v in {"scenario": scenario, "name": name, "version": version, "retrieve": retrieve}.items() if v}

    def _import(self, file):
        """file: the path of a YAML file, or its text."""
        if hasattr(file, "read"):
            text = file.read()
        elif os.path.exists(str(file)):
            with open(file, encoding="utf-8") as f:
                text = f.read()
        else:
            text = file
        return self._send("POST", self.path + "/import", text.decode() if isinstance(text, bytes) else str(text))


class PromptTemplateClient(_Registry):
    path = "/lm/promptTemplates"
    by_name = "/lm/scenarios/{}/promptTemplates/{}/versions/{}"

    def create_prompt_template(self, scenario, name, version, prompt_template_spec):
        """Saves a template. When the version is there already, this is its next iteration."""
        body = PromptTemplatePostRequest(scenario=scenario, name=name, version=version, spec=prompt_template_spec)
        return PromptTemplatePostResponse(**self._send("POST", self.path, body.model_dump()))

    def get_prompt_templates(self, scenario=None, name=None, version=None, retrieve="both"):
        """The heads of all versions. retrieve: both, imperative (saved with the API or in SAP AI Launchpad) or declarative (from Git)."""
        return PromptTemplateListResponse(**self._send("GET", self.path, params=self._query(scenario, name, version, retrieve)))

    def get_prompt_template_by_id(self, template_id):
        return PromptTemplateGetResponse(**self._send("GET", f"{self.path}/{template_id}"))

    def get_prompt_template_history(self, scenario, name, version):
        """All iterations of one version, the newest one first."""
        return PromptTemplateListResponse(**self._send("GET", self._named(scenario, name, version, "history")))

    def delete_prompt_template_by_id(self, template_id):
        return PromptTemplateDeleteResponse(**self._send("DELETE", f"{self.path}/{template_id}"))

    def fill_prompt_template_by_id(self, template_id, input_params):
        """The messages with the values in their placeholders: response.parsed_prompt"""
        body = PromptTemplateSubstitutionRequest(input_params=input_params).model_dump()
        return PromptTemplateSubstitutionResponse(**self._send("POST", f"{self.path}/{template_id}/substitution", body))

    def fill_prompt_template(self, scenario, name, version, input_params):
        body = PromptTemplateSubstitutionRequest(input_params=input_params).model_dump()
        return PromptTemplateSubstitutionResponse(**self._send("POST", self._named(scenario, name, version, "substitution"), body))

    def export_prompt_template(self, template_id):
        """The template as a YAML file, as a Git repository for declarative templates wants it."""
        return self._send("GET", f"{self.path}/{template_id}/export")

    def import_prompt_template(self, file):
        return PromptTemplatePostResponse(**self._import(file))


class OrchestrationConfigClient(_Registry):
    path = "/registry/v2/orchestrationConfigs"
    by_name = "/registry/v2/scenarios/{}/orchestrationConfigs/{}/versions/{}"

    def create_orchestration_config(self, scenario, name, version, spec):
        """Saves an OrchestrationConfig (gen_ai_hub.orchestration_v2). When the version is there already, this is its next iteration."""
        body = OrchestrationConfigPostRequest(scenario=scenario, name=name, version=version, spec=spec)
        return OrchestrationConfigPostResponse(**self._send("POST", self.path, body.model_dump()))

    def get_orchestration_configs(self, scenario=None, name=None, version=None, retrieve="both"):
        return OrchestrationConfigListResponse(**self._send("GET", self.path, params=self._query(scenario, name, version, retrieve)))

    def get_orchestration_config_by_id(self, config_id):
        return OrchestrationConfigGetResponse(**self._send("GET", f"{self.path}/{config_id}"))

    def get_orchestration_config_history(self, scenario, name, version):
        """All iterations of one version, the newest one first."""
        return OrchestrationConfigListResponse(**self._send("GET", self._named(scenario, name, version, "history")))

    def delete_orchestration_config_by_id(self, config_id):
        return OrchestrationConfigDeleteResponse(**self._send("DELETE", f"{self.path}/{config_id}"))

    def export_orchestration_config(self, config_id):
        """The configuration as a YAML file."""
        return self._send("GET", f"{self.path}/{config_id}/export")

    def import_orchestration_config(self, file):
        return OrchestrationConfigPostResponse(**self._import(file))
