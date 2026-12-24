"""ChatOpenAI, OpenAI and OpenAIEmbeddings for the deployments that speak the API of OpenAI (GPT, Mistral, Sonar ...)."""
import copy
import json

from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.runnables import Runnable
from langchain_core.utils.function_calling import convert_to_json_schema

from ..core.proxy_clients import get_proxy_client
from ..native.openai.clients import API_VERSION, APIError, json_schema

PARAMS = ("top_p", "n", "seed", "stop", "frequency_penalty", "presence_penalty", "logprobs", "top_logprobs", "logit_bias",
          "reasoning_effort", "verbosity", "service_tier", "extra_body")


class ChatOpenAI(BaseChatModel):
    def __init__(self, proxy_model_name=None, model_name=None, model=None, deployment_id=None, config_name=None,
                 config_id=None, proxy_client=None, temperature=None, max_tokens=None, reasoning=None, model_kwargs=None, **kw):
        self.proxy_client = proxy_client or get_proxy_client()
        self.model_name = proxy_model_name or model_name or model
        self.deployment = self.proxy_client.select_deployment(model_name=self.model_name, deployment_id=deployment_id,
                                                              config_name=config_name, config_id=config_id)
        self.model_name = self.model_name or self.deployment.model_name
        self.temperature, self.max_tokens = temperature, kw.pop("max_completion_tokens", max_tokens)
        if reasoning and reasoning.get("effort"):
            kw.setdefault("reasoning_effort", reasoning["effort"])
        self.model_kwargs = {**{k: kw[k] for k in PARAMS if kw.get(k) is not None}, **(model_kwargs or {})}

    def _with_schema(self, schema, method=None, strict=None):
        name, _, body = convert_to_json_schema(schema)
        if method == "function_calling":
            return self.bind_tools([schema], tool_choice=name)
        c = copy.copy(self)
        if method == "json_mode":
            form = {"type": "json_object"}
        else:
            body = json_schema(schema) if hasattr(schema, "model_json_schema") else body
            form = {"type": "json_schema", "json_schema": {"name": name, "schema": body, **({} if strict is None else {"strict": strict})}}
        c.model_kwargs = {**self.model_kwargs, "response_format": form}
        return c

    def _chat(self, messages):
        body = {"messages": [m.to_openai() for m in messages], **self.model_kwargs}
        if self.temperature is not None:
            body["temperature"] = self.temperature
        if self.max_tokens is not None:
            body["max_completion_tokens"] = self.max_tokens
        if self.tools:
            body["tools"] = self.tools
            if self.tool_choice:
                body["tool_choice"] = self.tool_choice
        st, js = self.proxy_client.post(self.deployment.url + "/chat/completions", body, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        msg = js["choices"][0]["message"]
        calls = [{"name": c["function"]["name"], "args": json.loads(c["function"].get("arguments") or "{}"), "id": c.get("id"), "type": "tool_call"}
                 for c in (msg.get("tool_calls") or [])]
        u = js.get("usage") or {}
        usage = {"input_tokens": u.get("prompt_tokens", 0), "output_tokens": u.get("completion_tokens", 0), "total_tokens": u.get("total_tokens", 0)}
        if u.get("completion_tokens_details"):
            usage["output_token_details"] = {"reasoning": u["completion_tokens_details"].get("reasoning_tokens", 0)}
        return AIMessage(msg.get("content") or "", tool_calls=calls, usage_metadata=usage,
                         response_metadata={"model_name": js.get("model"), "finish_reason": js["choices"][0].get("finish_reason")},
                         id="run-" + str(js.get("id", "")))

    def __repr__(self):
        return f"ChatOpenAI(proxy_model_name={self.model_name!r}, deployment_id={self.deployment.deployment_id!r})"


class OpenAI(Runnable):
    """A model that takes a text and gives a text."""

    def __init__(self, proxy_model_name=None, **kw):
        self.chat = ChatOpenAI(proxy_model_name, **kw)

    def invoke(self, input, config=None, **kw):
        return self.chat.invoke(input, config).text

    def __repr__(self):
        return f"OpenAI(proxy_model_name={self.chat.model_name!r}, deployment_id={self.chat.deployment.deployment_id!r})"


class OpenAIEmbeddings(Embeddings):
    def __init__(self, proxy_model_name=None, model_name=None, model=None, deployment_id=None, proxy_client=None, dimensions=None, **kw):
        self.proxy_client = proxy_client or get_proxy_client()
        self.model_name = proxy_model_name or model_name or model
        self.dimensions = dimensions
        self.deployment = self.proxy_client.select_deployment(model_name=self.model_name, deployment_id=deployment_id)

    def _embed(self, texts):
        body = {"input": list(texts), **({"dimensions": self.dimensions} if self.dimensions else {})}
        st, js = self.proxy_client.post(self.deployment.url + "/embeddings", body, {"api-version": API_VERSION})
        if st >= 400:
            raise APIError(st, js)
        return [d["embedding"] for d in js["data"]]

    def embed_documents(self, texts):
        return self._embed(texts)

    def embed_query(self, text):
        return self._embed([text])[0]


AzureChatOpenAI = ChatOpenAI
AzureOpenAIEmbeddings = OpenAIEmbeddings


def init_chat_model(proxy_client, deployment, top_k=None, **kw):
    return ChatOpenAI(deployment.model_name, deployment_id=deployment.deployment_id, proxy_client=proxy_client, **kw)


def init_embedding_model(proxy_client, deployment, **kw):
    return OpenAIEmbeddings(deployment.model_name, deployment_id=deployment.deployment_id, proxy_client=proxy_client, **kw)
