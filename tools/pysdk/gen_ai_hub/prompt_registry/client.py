"""PromptTemplateClient: the Prompt Registry (imperative API) of SAP AI Core."""
import json

from _mybtp import Obj
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client


class PromptTemplateClient:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.url = self.proxy_client.ai_core_client.base_url + "/lm/promptTemplates"

    def _call(self, method, path="", body=None, params=None):
        st, js = self.proxy_client.request(method, self.url + path, body, params)
        if st >= 400:
            raise ValueError(f"{st}: {json.dumps(js)}")
        return Obj(js)

    def create_prompt_template(self, scenario, name, version, prompt_template_spec):
        return self._call("POST", "", {"name": name, "version": version, "scenario": scenario, "spec": prompt_template_spec.to_dict()})

    def get_prompt_templates(self, scenario=None, name=None, version=None, retrieve="both"):
        return self._call("GET", "", params={k: v for k, v in {"scenario": scenario, "name": name, "version": version}.items() if v})

    def get_prompt_template_by_id(self, template_id):
        return self._call("GET", f"/{template_id}")

    def delete_prompt_template_by_id(self, template_id):
        return self._call("DELETE", f"/{template_id}")

    def fill_prompt_template_by_id(self, template_id, input_params):
        return self._call("POST", f"/{template_id}/substitution", {"inputParams": input_params})
