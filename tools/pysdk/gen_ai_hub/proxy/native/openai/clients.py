import json

from _mybtp import Obj
from ...core.proxy_clients import get_proxy_client

API_VERSION = "2024-10-21"


class OpenAIObject(Obj):
    def model_dump(self, **kw):
        return self._raw

    def model_dump_json(self, indent=None, **kw):
        return json.dumps(self._raw, indent=indent)

    def to_json(self, indent=2):
        return json.dumps(self._raw, indent=indent)


class APIError(Exception):
    def __init__(self, status, body):
        self.status_code = status
        self.body = body
        msg = ((body or {}).get("error") or {}).get("message") if isinstance((body or {}).get("error"), dict) else (body or {}).get("message")
        super().__init__(f"Error code: {status} - {json.dumps(body)[:500] if not msg else msg}")


def _pick(proxy_client, model, model_name, deployment_id, config_name, config_id):
    pc = proxy_client or get_proxy_client()
    d = pc.select_deployment(model_name=model_name or model, deployment_id=deployment_id, config_name=config_name, config_id=config_id)
    return pc, d


class _ChatCompletions:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client

    def create(self, model=None, messages=None, model_name=None, deployment_id=None, config_name=None, config_id=None,
               proxy_client=None, stream=False, **kw):
        if not messages:
            raise TypeError("create() missing required argument: 'messages'")
        pc, d = _pick(proxy_client or self.proxy_client, model, model_name, deployment_id, config_name, config_id)
        body = dict(kw, messages=[m.to_dict() if hasattr(m, "to_dict") else m for m in messages])
        st, js = pc.post(d.url + "/chat/completions", body, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        return OpenAIObject(js)


class _Chat:
    def __init__(self, proxy_client=None):
        self.completions = _ChatCompletions(proxy_client)


class _Embeddings:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client

    def create(self, input, model=None, model_name=None, deployment_id=None, config_name=None, config_id=None,
               proxy_client=None, **kw):
        pc, d = _pick(proxy_client or self.proxy_client, model, model_name, deployment_id, config_name, config_id)
        st, js = pc.post(d.url + "/embeddings", dict(kw, input=input), {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        return OpenAIObject(js)


class _Completions:
    def create(self, *a, **kw):
        raise APIError(400, {"error": {"message": "The completions API is not offered for chat models in the generative AI hub. Use chat.completions.create()."}})


class OpenAI:
    def __init__(self, proxy_client=None, **kw):
        self.proxy_client = proxy_client
        self.chat = _Chat(proxy_client)
        self.embeddings = _Embeddings(proxy_client)
        self.completions = _Completions()


AsyncOpenAI = OpenAI
chat = _Chat()
embeddings = _Embeddings()
completions = _Completions()
