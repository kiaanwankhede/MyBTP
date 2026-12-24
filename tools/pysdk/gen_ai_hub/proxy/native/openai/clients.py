"""The clients of the openai package with the deployments of SAP AI Core behind them. A call finds its deployment by model or
model_name, model_version, deployment_id, config_name or config_id; everything else works as in the openai package."""
import json

import openai
from _mybtp import Async
from openai._client import Client, HTTPResponse, json_schema  # noqa: F401
from openai._exceptions import APIConnectionError, APIStatusError as APIError, BadRequestError  # noqa: F401

from ...core.proxy_clients import get_proxy_client

API_VERSION = "2024-10-21"


class OpenAI(Client):
    _where = ("model", "model_name", "model_version", "deployment_id", "config_name", "config_id", "proxy_client")

    def __init__(self, proxy_client=None, api_version=API_VERSION, **kw):
        super().__init__()
        self.proxy_client, self.api_version = proxy_client, api_version

    def _send(self, route, body, where, query, headers):
        pc = where.pop("proxy_client", None) or self.proxy_client or get_proxy_client()
        name = where.pop("model", None)
        deployment = pc.select_deployment(**dict(where, model_name=where.get("model_name") or name))
        r = pc.send("POST", deployment.url + route, json.dumps(body), {"api-version": self.api_version, **query}, headers)
        if not r["status"]:
            raise APIConnectionError(message=f"Connection error. {r.get('error') or ''}".strip())
        return HTTPResponse(r["status"], r.get("headers"), r.get("text"))


class AsyncOpenAI(Async):
    def __init__(self, proxy_client=None, **kw):
        super().__init__(OpenAI(proxy_client, **kw))


class _Completions:
    def create(self, **kw):
        body = {"error": {"code": "400", "message": "The completions API is not offered for chat models in the generative AI hub. Use chat.completions.create()."}}
        raise BadRequestError(f"Error code: 400 - {body}", response=HTTPResponse(400, {}, json.dumps(body)), body=body["error"])


_client = OpenAI()
chat, responses, embeddings, completions = _client.chat, _client.responses, _client.embeddings, _Completions()
