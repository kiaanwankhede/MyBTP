import json

from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage

from ..core.proxy_clients import get_proxy_client
from ..native.openai.clients import APIError, API_VERSION


class ChatOpenAI(BaseChatModel):
    def __init__(self, proxy_model_name=None, model_name=None, model=None, deployment_id=None, config_name=None,
                 config_id=None, proxy_client=None, temperature=None, max_tokens=None, **kw):
        self.proxy_client = proxy_client or get_proxy_client()
        self.model_name = proxy_model_name or model_name or model
        self.deployment = self.proxy_client.select_deployment(model_name=self.model_name, deployment_id=deployment_id,
                                                              config_name=config_name, config_id=config_id)
        self.model_name = self.model_name or self.deployment.model_name
        self.temperature, self.max_tokens, self.extra = temperature, max_tokens, kw

    def _chat(self, messages):
        body = {"messages": [m.to_openai() for m in messages]}
        if self.temperature is not None:
            body["temperature"] = self.temperature
        if self.max_tokens is not None:
            body["max_tokens"] = self.max_tokens
        if self.tools:
            body["tools"] = self.tools
        st, js = self.proxy_client.post(self.deployment.url + "/chat/completions", body, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        msg = js["choices"][0]["message"]
        calls = [{"name": c["function"]["name"], "args": json.loads(c["function"].get("arguments") or "{}"), "id": c.get("id"), "type": "tool_call"}
                 for c in (msg.get("tool_calls") or [])]
        u = js.get("usage") or {}
        return AIMessage(msg.get("content") or "", tool_calls=calls,
                         usage_metadata={"input_tokens": u.get("prompt_tokens", 0), "output_tokens": u.get("completion_tokens", 0), "total_tokens": u.get("total_tokens", 0)},
                         response_metadata={"model_name": js.get("model"), "finish_reason": js["choices"][0].get("finish_reason")},
                         id="run-" + str(js.get("id", "")))

    def __repr__(self):
        return f"ChatOpenAI(proxy_model_name={self.model_name!r}, deployment_id={self.deployment.deployment_id!r})"


class OpenAIEmbeddings(Embeddings):
    def __init__(self, proxy_model_name=None, model_name=None, model=None, deployment_id=None, proxy_client=None, **kw):
        self.proxy_client = proxy_client or get_proxy_client()
        self.model_name = proxy_model_name or model_name or model
        self.deployment = self.proxy_client.select_deployment(model_name=self.model_name, deployment_id=deployment_id)

    def _embed(self, texts):
        st, js = self.proxy_client.post(self.deployment.url + "/embeddings", {"input": list(texts)}, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        return [d["embedding"] for d in js["data"]]

    def embed_documents(self, texts):
        return self._embed(texts)

    def embed_query(self, text):
        return self._embed([text])[0]


AzureChatOpenAI = ChatOpenAI
AzureOpenAIEmbeddings = OpenAIEmbeddings
