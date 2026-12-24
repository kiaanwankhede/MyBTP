"""Claude, Nova and Titan with the calls of boto3's bedrock-runtime client: invoke_model with the body of the model family,
converse with one format for every chat model, and both as a stream. The deployment in SAP AI Core decides the model,
so a modelId is not needed."""
import base64
import io
import json

import boto3  # noqa: F401
from _mybtp import Async, each_async
from botocore.exceptions import ClientError, ParamValidationError

from ...core.proxy_clients import get_proxy_client

CONVERSE = ("messages", "system", "inferenceConfig", "toolConfig", "guardrailConfig", "additionalModelRequestFields",
            "promptVariables", "additionalModelResponseFieldPaths", "requestMetadata", "performanceConfig", "serviceTier",
            "outputConfig")
INVOKE = ("body", "contentType", "accept", "trace", "guardrailIdentifier", "guardrailVersion", "performanceConfigLatency",
          "serviceTier")


def _plain(v):
    """Pictures and documents are bytes in Python; in JSON they are base64 text."""
    if isinstance(v, (bytes, bytearray)):
        return base64.b64encode(bytes(v)).decode()
    if isinstance(v, dict):
        return {k: _plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [_plain(x) for x in v]
    return v


def _check(kw, allowed):
    kw.pop("modelId", None)
    wrong = [k for k in kw if k not in allowed]
    if wrong:
        raise ParamValidationError("\n".join(f'Unknown parameter in input: "{k}", must be one of: modelId, {", ".join(allowed)}' for k in wrong))


class StreamingBody(io.BytesIO):
    """The body of an answer: read() returns its bytes once."""


class ClientWrapper:
    def __init__(self, proxy_client, deployment):
        self.proxy_client, self.deployment = proxy_client, deployment

    def _call(self, operation, route, body, stream=False):
        send = self.proxy_client.stream if stream else self.proxy_client.post
        st, js = send(self.deployment.url + route, body)
        if st < 400:
            return js, {"HTTPStatusCode": st, "RetryAttempts": 0}
        error = js.get("error") or {}
        message = js.get("message") or (error.get("message") if isinstance(error, dict) else str(error)) or json.dumps(js)
        code = {400: "ValidationException", 403: "AccessDeniedException", 404: "ResourceNotFoundException", 429: "ThrottlingException"}
        raise ClientError({"Error": {"Code": code.get(st, "ServiceUnavailableException"), "Message": message},
                           "ResponseMetadata": {"HTTPStatusCode": st}}, operation)

    @staticmethod
    def _body(kw):
        _check(kw, INVOKE)
        body = kw.get("body") or "{}"
        if not isinstance(body, (str, bytes, bytearray)):
            raise ParamValidationError(f"Invalid type for parameter body, value: {body}, type: {type(body)}, valid types: <class 'bytes'>, "
                                       "<class 'bytearray'>, file-like object")
        return json.loads(body)

    def invoke_model(self, **kw):
        js, meta = self._call("InvokeModel", "/invoke", self._body(kw))
        return {"ResponseMetadata": meta, "contentType": "application/json", "body": StreamingBody(json.dumps(js).encode())}

    def invoke_model_with_response_stream(self, **kw):
        events, meta = self._call("InvokeModelWithResponseStream", "/invoke-with-response-stream", self._body(kw), stream=True)
        chunks = ({"chunk": {"bytes": json.dumps(e).encode()}} for e in events)
        return {"ResponseMetadata": meta, "contentType": "application/json", "body": chunks}

    def converse(self, **kw):
        _check(kw, CONVERSE)
        js, meta = self._call("Converse", "/converse", _plain(kw))
        return {"ResponseMetadata": meta, **js}

    def converse_stream(self, **kw):
        _check(kw, CONVERSE)
        events, meta = self._call("ConverseStream", "/converse-stream", _plain(kw), stream=True)
        return {"ResponseMetadata": meta, "stream": iter(events)}


class Session:
    """Session().client(model_name=...) finds the RUNNING deployment of the model and returns its client."""

    def client(self, model_name=None, model_version=None, deployment_id=None, config_name=None, config_id=None, proxy_client=None, **kw):
        pc = proxy_client or get_proxy_client()
        d = pc.select_deployment(model_name=model_name, model_version=model_version, deployment_id=deployment_id,
                                 config_name=config_name, config_id=config_id)
        return ClientWrapper(pc, d)


class AsyncClientWrapper:
    """The same calls for await. The body of an answer is read with await, a stream with async for."""

    def __init__(self, client):
        self._client = client

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def close(self):
        """Nothing to close in the practice kernel."""

    async def invoke_model(self, **kw):
        r = self._client.invoke_model(**kw)
        return {**r, "body": Async(r["body"])}

    async def invoke_model_with_response_stream(self, **kw):
        r = self._client.invoke_model_with_response_stream(**kw)
        return {**r, "body": each_async(r["body"])}

    async def converse(self, **kw):
        return self._client.converse(**kw)

    async def converse_stream(self, **kw):
        r = self._client.converse_stream(**kw)
        return {**r, "stream": each_async(r["stream"])}


class AsyncSession(Session):
    """client = await AsyncSession().async_client(model_name=...), or: async with await session.async_client(...) as client:"""

    async def async_client(self, *args, **kw):
        return AsyncClientWrapper(self.client(*args, **kw))
