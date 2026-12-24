"""langchain-openai (practice build): ChatOpenAI, OpenAI, OpenAIEmbeddings and their Azure variants on a client of the openai
package. gen_ai_hub.proxy.langchain brings the client that reaches SAP AI Core."""
import json

import openai
from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel, BaseLLM
from langchain_core.messages import AIMessage, AIMessageChunk
from langchain_core.utils.function_calling import convert_to_json_schema
from openai._client import json_schema

__version__ = "1.8.11"

SETTINGS = ("temperature", "top_p", "n", "seed", "stop", "frequency_penalty", "presence_penalty", "logprobs", "top_logprobs", "logit_bias",
            "reasoning_effort", "verbosity", "service_tier", "extra_body")


def _usage(u):
    """The tokens in the words of LangChain."""
    if u is None:
        return None
    read, thought = u.prompt_tokens_details, u.completion_tokens_details
    return {"input_tokens": u.prompt_tokens or 0, "output_tokens": u.completion_tokens or 0, "total_tokens": u.total_tokens or 0,
            "input_token_details": {"cache_read": read.cached_tokens or 0} if read else {},
            "output_token_details": {"reasoning": thought.reasoning_tokens or 0} if thought else {}}


def _calls(calls):
    """The tool calls of an answer; the ones with broken JSON apart."""
    good, bad = [], []
    for c in calls or []:
        try:
            good.append({"name": c.function.name, "args": json.loads(c.function.arguments or "{}"), "id": c.id})
        except ValueError as e:
            bad.append({"name": c.function.name, "args": c.function.arguments, "id": c.id, "error": str(e), "type": "invalid_tool_call"})
    return good, bad


class ChatOpenAI(BaseChatModel):
    """model, temperature, max_tokens, reasoning_effort and the other settings of the API. client: an openai.OpenAI object."""

    def __init__(self, model="gpt-3.5-turbo", client=None, max_tokens=None, reasoning=None, model_kwargs=None, streaming=False, stream_usage=True, **kw):
        self.model_name, self.streaming, self.stream_usage = kw.pop("model_name", None) or model, streaming, stream_usage
        self.max_tokens = kw.pop("max_completion_tokens", max_tokens)
        if reasoning and reasoning.get("effort"):
            kw.setdefault("reasoning_effort", reasoning["effort"])
        for k in SETTINGS:
            setattr(self, k, kw.pop(k, None))
        self.model_kwargs = dict(model_kwargs or {})
        self.client = client or self._client(kw)

    def _client(self, kw):
        names = {"api_key": ("api_key", "openai_api_key"), "base_url": ("base_url", "openai_api_base"), "timeout": ("timeout", "request_timeout"),
                 "max_retries": ("max_retries",), "default_headers": ("default_headers",)}
        given = {to: next((kw[n] for n in many if kw.get(n) is not None), None) for to, many in names.items()}
        return openai.OpenAI(**{k: v for k, v in given.items() if v is not None})

    def _where(self):
        """How the client finds the model."""
        return {"model": self.model_name}

    def _with_schema(self, schema, method=None, strict=None):
        name, _, body = convert_to_json_schema(schema)
        if method == "function_calling":
            return self.bind_tools([schema], tool_choice=name)
        if method == "json_mode":
            return self.bind(response_format={"type": "json_object"})
        if hasattr(schema, "model_json_schema"):
            body, strict = json_schema(schema), True if strict is None else strict
        return self.bind(response_format={"type": "json_schema", "json_schema": {"name": name, "schema": body, **({} if strict is None else {"strict": strict})}})

    def _request(self, messages):
        body = {**self._where(), "messages": [m.to_openai() for m in messages], **{k: getattr(self, k) for k in SETTINGS if getattr(self, k) is not None}}
        if self.max_tokens is not None:
            body["max_completion_tokens"] = self.max_tokens
        if self.tools:
            body.update({"tools": self.tools, **({"tool_choice": self.tool_choice} if self.tool_choice else {})})
        return {**body, **self.model_kwargs}

    def _chat(self, messages):
        r = self.client.chat.completions.create(**self._request(messages))
        choice, (calls, broken) = r.choices[0], _calls(r.choices[0].message.tool_calls)
        about = {"token_usage": r.usage.to_dict() if r.usage else None, "model_provider": "openai", "model_name": r.model, "system_fingerprint": r.system_fingerprint,
                 "id": r.id, "finish_reason": choice.finish_reason, "logprobs": choice.logprobs}
        return AIMessage(choice.message.content or "", tool_calls=calls, invalid_tool_calls=broken, usage_metadata=_usage(r.usage), response_metadata=about,
                         additional_kwargs={"refusal": choice.message.refusal})

    def _pieces(self, messages):
        options = {"stream_options": {"include_usage": True}} if self.stream_usage else {}
        for chunk in self.client.chat.completions.create(**self._request(messages), stream=True, **options):
            about = {"model_provider": "openai"}
            if not chunk.choices:
                if chunk.usage:
                    yield AIMessageChunk("", response_metadata=about, usage_metadata=_usage(chunk.usage))
                continue
            choice, pieces = chunk.choices[0], []
            for c in choice.delta.tool_calls or []:
                pieces.append({"name": c.function.name, "args": c.function.arguments, "id": c.id, "index": c.index})
            if choice.finish_reason:
                about.update(finish_reason=choice.finish_reason, model_name=chunk.model, system_fingerprint=chunk.system_fingerprint)
            yield AIMessageChunk(choice.delta.content or "", tool_call_chunks=pieces, response_metadata=about)

    def __repr__(self):
        return f"{type(self).__name__}(model_name={self.model_name!r}, temperature={self.temperature!r}, max_tokens={self.max_tokens!r})"


class AzureChatOpenAI(ChatOpenAI):
    def _client(self, kw):
        names = {"azure_endpoint": "azure_endpoint", "azure_deployment": "azure_deployment", "api_version": "api_version", "openai_api_version": "api_version",
                 "api_key": "api_key", "openai_api_key": "api_key", "azure_ad_token": "azure_ad_token"}
        self.model_name = kw.get("azure_deployment") or self.model_name
        return openai.AzureOpenAI(**{to: kw[k] for k, to in names.items() if kw.get(k) is not None})


class OpenAI(BaseLLM):
    """A model that takes a text and gives a text."""
    chat_class = ChatOpenAI

    def __init__(self, *args, **kw):
        self.chat = self.chat_class(*args, **kw)

    def _call(self, prompt, stop=None, **kw):
        return self.chat.invoke(prompt, stop=stop, **kw).text

    def stream(self, input, config=None, **kw):
        for piece in self.chat.stream(input, config, **kw):
            yield piece.text

    def __repr__(self):
        return f"{type(self).__name__}(model_name={self.chat.model_name!r})"


class OpenAIEmbeddings(Embeddings):
    def __init__(self, model="text-embedding-ada-002", client=None, dimensions=None, chunk_size=1000, **kw):
        self.model, self.dimensions, self.chunk_size = model, dimensions, chunk_size
        self.client = client or openai.OpenAI(**{k: kw[k] for k in ("api_key", "base_url") if kw.get(k) is not None})

    def _where(self):
        return {"model": self.model}

    def embed_documents(self, texts, chunk_size=None):
        texts, size, out = list(texts), chunk_size or self.chunk_size, []
        for i in range(0, len(texts), size):
            r = self.client.embeddings.create(input=texts[i:i + size], **self._where(), **({"dimensions": self.dimensions} if self.dimensions else {}))
            out += [d.embedding for d in r.data]
        return out

    def embed_query(self, text):
        return self.embed_documents([text])[0]


AzureOpenAIEmbeddings = OpenAIEmbeddings
