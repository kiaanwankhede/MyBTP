"""chat.completions (create, parse, stream=True), responses (create, parse, stream=True) and embeddings of the openai package. The
model is found by model or model_name, model_version, deployment_id, config_name or config_id."""
import json

from _mybtp import Async, Obj
from ...core.proxy_clients import get_proxy_client

API_VERSION = "2024-10-21"


class OpenAIObject(Obj):
    _optional = ("tool_calls", "function_call", "refusal", "parsed", "audio", "annotations", "logprobs", "usage", "system_fingerprint",
                 "service_tier", "completion_tokens_details", "prompt_tokens_details", "error", "incomplete_details")

    def model_dump(self, **kw):
        return self._raw

    def model_dump_json(self, indent=None, **kw):
        return json.dumps(self._raw, indent=indent)

    def to_json(self, indent=2):
        return json.dumps(self._raw, indent=indent)


OpenAIObject._nested = OpenAIObject


class Response(OpenAIObject):
    """The answer of the Responses API: output is a list of reasoning, message and function_call items."""
    output_parsed = None

    @property
    def output_text(self):
        return "".join(p.text for item in self.output if item.type == "message" for p in item.content if p.type == "output_text")


class APIError(Exception):
    def __init__(self, status, body):
        self.status_code = status
        self.body = body
        msg = ((body or {}).get("error") or {}).get("message") if isinstance((body or {}).get("error"), dict) else (body or {}).get("message")
        super().__init__(f"Error code: {status} - {json.dumps(body)[:500] if not msg else msg}")


def json_schema(cls):
    """The strict JSON schema of a pydantic class: every field is required and no other field is allowed."""
    def strict(node):
        if isinstance(node, list):
            return [strict(x) for x in node]
        if not isinstance(node, dict):
            return node
        node = {k: strict(v) for k, v in node.items() if k != "default"}
        if isinstance(node.get("properties"), dict):
            node.update(required=list(node["properties"]), additionalProperties=False)
        return node
    return strict(cls.model_json_schema())


class _Resource:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client

    def _send(self, route, body, model=None, model_name=None, model_version=None, deployment_id=None, config_name=None, config_id=None,
              proxy_client=None, stream=False):
        pc = proxy_client or self.proxy_client or get_proxy_client()
        d = pc.select_deployment(model_name=model_name or model, model_version=model_version, deployment_id=deployment_id,
                                 config_name=config_name, config_id=config_id)
        st, js = (pc.stream if stream else pc.post)(d.url + route, body, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        return js


WHERE = ("model", "model_name", "model_version", "deployment_id", "config_name", "config_id", "proxy_client")


def _split(kw):
    """The parameters that find the deployment, and the ones of the request."""
    return {k: kw[k] for k in WHERE if k in kw}, {k: v for k, v in kw.items() if k not in WHERE}


class _ChatCompletions(_Resource):
    def create(self, messages=None, stream=False, **kw):
        if not messages:
            raise TypeError("create() missing required argument: 'messages'")
        where, rest = _split(kw)
        body = dict(rest, messages=[m.to_dict() if hasattr(m, "to_dict") else m for m in messages])
        if stream:
            return (OpenAIObject(e) for e in self._send("/chat/completions", dict(body, stream=True), stream=True, **where))
        return OpenAIObject(self._send("/chat/completions", body, **where))

    def parse(self, messages=None, response_format=None, **kw):
        """create() with a pydantic class as the format; choices[0].message.parsed is an object of the class."""
        schema = {"type": "json_schema", "json_schema": {"name": response_format.__name__, "schema": json_schema(response_format), "strict": True}}
        response = self.create(messages, response_format=schema, **kw)
        for choice in response.choices:
            if choice.message.content:
                choice.message.parsed = response_format(**json.loads(choice.message.content))
        return response


class _Chat:
    def __init__(self, proxy_client=None):
        self.completions = _ChatCompletions(proxy_client)


class _Responses(_Resource):
    def create(self, input=None, stream=False, **kw):
        where, rest = _split(kw)
        items = input if isinstance(input, str) or input is None else [x.to_dict() if hasattr(x, "to_dict") else x for x in input]
        if stream:
            return (OpenAIObject(e) for e in self._send("/responses", dict(rest, input=items, stream=True), stream=True, **where))
        return Response(self._send("/responses", dict(rest, input=items), **where))

    def parse(self, input=None, text_format=None, **kw):
        """create() with a pydantic class as the format; output_parsed is an object of the class."""
        form = {"type": "json_schema", "name": text_format.__name__, "schema": json_schema(text_format), "strict": True}
        response = self.create(input, text={"format": form}, **kw)
        if response.output_text:
            response.output_parsed = text_format(**json.loads(response.output_text))
        return response


class _Embeddings(_Resource):
    def create(self, input=None, **kw):
        where, rest = _split(kw)
        return OpenAIObject(self._send("/embeddings", dict(rest, input=input), **where))


class _Completions:
    def create(self, *a, **kw):
        raise APIError(400, {"error": {"message": "The completions API is not offered for chat models in the generative AI hub. Use chat.completions.create()."}})


class OpenAI:
    def __init__(self, proxy_client=None, **kw):
        self.proxy_client = proxy_client
        self.chat = _Chat(proxy_client)
        self.responses = _Responses(proxy_client)
        self.embeddings = _Embeddings(proxy_client)
        self.completions = _Completions()

    @property
    def beta(self):
        """The older way to structured answers: client.beta.chat.completions.parse(...)"""
        return self


class AsyncOpenAI(Async):
    def __init__(self, proxy_client=None, **kw):
        super().__init__(OpenAI(proxy_client, **kw))


chat = _Chat()
responses = _Responses()
embeddings = _Embeddings()
completions = _Completions()
