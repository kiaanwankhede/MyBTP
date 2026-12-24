"""OrchestrationService (v1): POST <orchestration deployment URL>/completion."""
import json
import time

from _mybtp import Obj
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client
from .exceptions import OrchestrationError
from .models.base import ser


class OrchestrationResponse(Obj):
    _optional = ("tool_calls", "reasoning_content", "refusal", "logprobs", "citations", "system_fingerprint", "completion_tokens_details",
                 "prompt_tokens_details", "module_results")


OrchestrationResponse._nested = OrchestrationResponse


class OrchestrationService:
    def __init__(self, api_url=None, config=None, proxy_client=None, deployment_id=None, config_name=None, config_id=None, timeout=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.config = config
        if api_url:
            self.api_url = api_url.rstrip("/")
        else:
            d = self.proxy_client.select_deployment(deployment_id=deployment_id, config_name=config_name, config_id=config_id, scenario_id="orchestration")
            self.api_url = d.url

    def _body(self, config, template_values, history):
        c = config or self.config
        if c is None:
            raise ValueError("A configuration is required: OrchestrationService(config=...) or run(config=...)")
        vals = {v.name: v.value for v in (template_values or [])}
        return {"orchestration_config": c.to_dict(), "input_params": vals, "messages_history": [ser(m) for m in (history or [])]}

    def run(self, config=None, template_values=None, history=None, timeout=None):
        st, js = self.proxy_client.post(self.api_url + "/completion", self._body(config, template_values, history))
        if st >= 400:
            raise OrchestrationError(js.get("request_id"), js.get("message") or json.dumps(js), js.get("code", st), js.get("location"), js.get("module_results"))
        return OrchestrationResponse(js)

    def run_with_retries(self, *args, **kw):
        """run(), and again after a pause when the service is busy (429) or fails (5xx)."""
        for pause in (1, 2, 4):
            try:
                return self.run(*args, **kw)
            except OrchestrationError as e:
                if e.code != 429 and int(e.code or 0) < 500:
                    raise
                time.sleep(pause)
        return self.run(*args, **kw)

    def stream(self, config=None, template_values=None, history=None, stream_options=None, timeout=None):
        r = self.run(config, template_values, history)
        text = r.orchestration_result.choices[0].message.content or ""
        words = text.split(" ")
        for i, w in enumerate(words):
            yield OrchestrationResponse({"request_id": r.request_id, "orchestration_result": {"choices": [{"index": 0, "delta": {"role": "assistant", "content": w + (" " if i < len(words) - 1 else "")}, "finish_reason": "stop" if i == len(words) - 1 else None}]}})
