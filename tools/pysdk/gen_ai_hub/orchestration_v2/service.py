"""OrchestrationService (v2): POST <orchestration deployment URL>/v2/completion."""
import json

from _mybtp import Obj
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client
from .exceptions import OrchestrationError
from .models.base import ser


class OrchestrationResponse(Obj):
    pass


class OrchestrationService:
    def __init__(self, proxy_client=None, config=None, api_url=None, deployment_id=None, config_name=None, config_id=None, timeout=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.config = config
        if api_url:
            self.api_url = api_url.rstrip("/")
        else:
            d = self.proxy_client.select_deployment(deployment_id=deployment_id, config_name=config_name, config_id=config_id, scenario_id="orchestration")
            self.api_url = d.url

    def run(self, config=None, placeholder_values=None, history=None, timeout=None):
        c = config or self.config
        if c is None:
            raise ValueError("A configuration is required: OrchestrationService(config=...) or run(config=...)")
        body = {"config": c.to_dict(), "placeholder_values": dict(placeholder_values or {}), "messages_history": [ser(m) for m in (history or [])]}
        st, js = self.proxy_client.post(self.api_url + "/v2/completion", body)
        if st >= 400:
            e = js.get("error") or js
            raise OrchestrationError(e.get("request_id"), e.get("message") or json.dumps(js), e.get("code", st), e.get("location"), e.get("intermediate_results"))
        return OrchestrationResponse(js)

    def stream(self, config=None, placeholder_values=None, history=None, **kw):
        r = self.run(config, placeholder_values, history)
        text = r.final_result.choices[0].message.content or ""
        words = text.split(" ")
        for i, w in enumerate(words):
            yield OrchestrationResponse({"request_id": r.request_id, "final_result": {"choices": [{"index": 0, "delta": {"role": "assistant", "content": w + (" " if i < len(words) - 1 else "")}}]}})
