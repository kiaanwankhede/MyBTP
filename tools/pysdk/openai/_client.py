"""The clients of the openai package: chat.completions, responses and embeddings, with streams, parsed answers and raw responses.

A client only has to know how to send one request (_send). OpenAI and AzureOpenAI send it to an address, the client of the
generative AI hub (gen_ai_hub.proxy.native.openai) to the deployment of the model in SAP AI Core."""
import json
import os
from urllib.parse import urlencode

import _mybtp
from _mybtp import Async

from . import _models as M
from ._exceptions import APIConnectionError, ContentFilterFinishReasonError, LengthFinishReasonError, OpenAIError, status_error

COMMON = "extra_headers extra_query extra_body timeout".split()
CHAT = """messages model audio frequency_penalty function_call functions logit_bias logprobs max_completion_tokens max_tokens metadata modalities n
parallel_tool_calls prediction presence_penalty prompt_cache_key prompt_cache_retention reasoning_effort response_format safety_identifier seed
service_tier stop store stream stream_options temperature tool_choice tools top_logprobs top_p user verbosity web_search_options""".split()
RESPONSES = """input model background context_management conversation include instructions max_output_tokens max_tool_calls metadata parallel_tool_calls
previous_response_id prompt prompt_cache_key prompt_cache_retention reasoning safety_identifier service_tier store stream stream_options temperature
text tool_choice tools top_logprobs top_p truncation user""".split()
EMBEDDINGS = "input model dimensions encoding_format user".split()


class HTTPResponse:
    def __init__(self, status_code, headers, text):
        self.status_code, self.headers, self.text = status_code, headers or {}, text or ""

    def json(self):
        return json.loads(self.text) if self.text else {}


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


class _FunctionTool(dict):
    model = None


def pydantic_function_tool(model, *, name=None, description=None):
    """A pydantic class as a tool. With parse() the arguments of a call are an object of the class: call.function.parsed_arguments"""
    described = description or model.__doc__
    function = {"name": name or model.__name__, "strict": True, "parameters": json_schema(model), **({"description": described} if described else {})}
    tool = _FunctionTool(type="function", function=function)
    tool.model = model
    return tool


def _read(cls, text):
    return cls.model_validate_json(text)


class Stream:
    """The events of a streamed answer, for a for loop or a with statement."""

    def __init__(self, cast, response):
        self.response, self._events = response, (cast(e) for e in _mybtp.sse(response.text))

    def __iter__(self):
        yield from self._events

    def __next__(self):
        return next(self._events)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def close(self):
        self._events.close()


class APIResponse:
    """The HTTP response before it is read: headers, status_code, and parse() for the usual object."""

    def __init__(self, response, cast):
        self.http_response, self._cast = response, cast
        self.status_code, self.headers, self.request_id = response.status_code, response.headers, response.headers.get("x-request-id")

    def parse(self):
        return self._cast(self.http_response)

    def json(self):
        return self.http_response.json()

    def read(self):
        return self.http_response.text.encode()

    def text(self):
        return self.http_response.text

    def iter_lines(self):
        yield from self.http_response.text.splitlines()

    def iter_text(self, chunk_size=None):
        yield from [self.http_response.text]

    def close(self):
        pass


class LegacyAPIResponse(APIResponse):
    """What with_raw_response gives: text and content are values, not calls."""
    text = property(lambda self: self.http_response.text)
    content = property(lambda self: self.http_response.text.encode())


class _Manager:
    """Opens something in a with statement."""

    def __init__(self, open_it):
        self._open = open_it

    def __enter__(self):
        self._thing = self._open()
        return self._thing

    def __exit__(self, *exc):
        self._thing.close()


class _Raw:
    """client.chat.completions.with_raw_response.create(...): the same calls, with the HTTP response as the result."""

    def __init__(self, resource, opens):
        self._resource, self._opens = resource, opens and resource._calls

    def __getattr__(self, name):
        if name not in self._resource._calls:
            raise AttributeError(name)

        def call(**kw):
            if self._opens:
                return _Manager(lambda: APIResponse(*self._resource._run(name, kw)))
            return LegacyAPIResponse(*self._resource._run(name, kw))
        return call


class _Resource:
    _calls = ("create",)  # the calls that send one request
    _opens = ()  # the ones for a with statement
    _names = ()  # the parameters of a request
    route = ""

    def __init__(self, client):
        self._client = client

    @property
    def with_raw_response(self):
        return _Raw(self, False)

    @property
    def with_streaming_response(self):
        return _Raw(self, True)

    def _run(self, call, kw):
        """The response of a call and the function that reads it."""
        body, cast = getattr(self, "_" + call)(dict(kw))
        where = {k: body.pop(k) for k in self._client._where if k in body}
        for k in body:
            if k not in self._names and k not in COMMON:
                raise TypeError(f"{type(self).__name__}.{call}() got an unexpected keyword argument '{k}'")
        headers, query, more = body.pop("extra_headers", None), body.pop("extra_query", None), body.pop("extra_body", None)
        body.pop("timeout", None)
        body = {**{k: v for k, v in body.items() if v is not None}, **(more or {})}
        response = self._client._send(self.route, body, where, query or {}, headers or {})
        if response.status_code >= 400:
            raise status_error(response)
        return response, cast

    def _result(self, call, kw):
        response, cast = self._run(call, kw)
        return cast(response)


def _plain(x):
    return x.to_dict() if hasattr(x, "to_dict") else x


def _parsed_completion(completion, response_format, tools):
    """The answers of a completion as objects of the pydantic classes."""
    classes = {t["function"]["name"]: t.model for t in tools or [] if getattr(t, "model", None)}
    for choice in completion.choices:
        if choice.finish_reason == "length":
            raise LengthFinishReasonError(completion=completion)
        if choice.finish_reason == "content_filter":
            raise ContentFilterFinishReasonError()
        message = choice.message
        for call in message.tool_calls or []:
            if call.function.name in classes:
                call.function.parsed_arguments = _read(classes[call.function.name], call.function.arguments)
        if isinstance(response_format, type) and message.content and not message.refusal:
            message.parsed = _read(response_format, message.content)
    return completion


class ChatCompletionStream:
    """The events of chat.completions.stream(): content.delta with the new piece and the text so far, content.done, chunk ...
    get_final_completion() reads the rest and gives the whole answer."""

    def __init__(self, chunks, response_format=None, tools=None):
        self._chunks, self._format, self._tools = chunks, response_format, tools
        self._raw, self._events = {"object": "chat.completion", "choices": []}, self._read_all()

    def _choice(self, index):
        while len(self._raw["choices"]) <= index:
            self._raw["choices"].append({"index": len(self._raw["choices"]), "finish_reason": None, "message": {"role": "assistant", "content": None}})
        return self._raw["choices"][index]

    def _add(self, chunk):
        """The chunk becomes a part of the answer. The result: the events that it causes."""
        raw, out = chunk.to_dict(), []
        self._raw.update({k: v for k, v in raw.items() if k not in ("choices", "object") and v is not None})
        for c in raw.get("choices") or []:
            choice, delta = self._choice(c.get("index", 0)), c.get("delta") or {}
            message = choice["message"]
            choice["finish_reason"] = c.get("finish_reason") or choice["finish_reason"]
            if delta.get("content"):
                message["content"] = (message["content"] or "") + delta["content"]
                out.append(M.BaseModel(type="content.delta", delta=delta["content"], snapshot=message["content"], parsed=None))
            for call in delta.get("tool_calls") or []:
                calls = message.setdefault("tool_calls", [])
                if call.get("index", 0) >= len(calls):
                    calls.append({"id": call.get("id"), "type": "function", "function": {"name": "", "arguments": ""}})
                mine, new = calls[call.get("index", 0)]["function"], call.get("function") or {}
                mine["name"] += new.get("name") or ""
                mine["arguments"] += new.get("arguments") or ""
                out.append(M.BaseModel(type="tool_calls.function.arguments.delta", name=mine["name"], index=call.get("index", 0),
                                       arguments=mine["arguments"], arguments_delta=new.get("arguments") or ""))
            if c.get("finish_reason") and message["content"]:
                out.append(M.BaseModel(type="content.done", content=message["content"], parsed=self._final().choices[choice["index"]].message.parsed))
            for i, call in enumerate(message.get("tool_calls") or [] if c.get("finish_reason") else []):
                out.append(M.BaseModel(type="tool_calls.function.arguments.done", name=call["function"]["name"], index=i, arguments=call["function"]["arguments"]))
        return out

    def _read_all(self):
        for chunk in self._chunks:
            events = self._add(chunk)
            yield M.BaseModel(type="chunk", chunk=chunk, snapshot=self.current_completion_snapshot)
            yield from events

    @property
    def current_completion_snapshot(self):
        return M.ParsedChatCompletion(**self._raw)

    def _final(self):
        return _parsed_completion(self.current_completion_snapshot, self._format, self._tools)

    def __iter__(self):
        yield from self._events

    def until_done(self):
        for _ in self._events:
            pass
        return self

    def get_final_completion(self):
        self.until_done()
        return self._final()

    def close(self):
        self._chunks.close()


class Completions(_Resource):
    _calls, _opens, _names, route = ("create", "parse"), ("stream",), CHAT, "/chat/completions"

    def _create(self, kw):
        if not kw.get("messages"):
            raise TypeError("Missing required arguments; Expected either ('messages' and 'model') or ('messages', 'model' and 'stream') arguments to be given")
        kw["messages"] = [_plain(m) for m in kw["messages"]]
        if kw.get("stream"):
            return kw, lambda r: Stream(lambda e: M.ChatCompletionChunk(**e), r)
        return kw, lambda r: M.ChatCompletion(**r.json())

    @staticmethod
    def _formatted(kw):
        """A pydantic class as response_format becomes its JSON schema."""
        form = kw.get("response_format")
        if isinstance(form, type):
            kw["response_format"] = {"type": "json_schema", "json_schema": {"name": form.__name__, "schema": json_schema(form), "strict": True}}
        return form

    def _parse(self, kw):
        form, tools = self._formatted(kw), kw.get("tools")
        return self._create(kw)[0], lambda r: _parsed_completion(M.ParsedChatCompletion(**r.json()), form, tools)

    def create(self, **kw):
        """An answer. stream=True gives its pieces one after the other."""
        return self._result("create", kw)

    def parse(self, **kw):
        """create() with a pydantic class as response_format: choices[0].message.parsed is an object of the class."""
        return self._result("parse", kw)

    def stream(self, **kw):
        """with client.chat.completions.stream(...) as stream: for event in stream: ..."""
        form = self._formatted(kw)
        return _Manager(lambda: ChatCompletionStream(self.create(**dict(kw, stream=True)), form, kw.get("tools")))


class ResponseStream:
    """The events of responses.stream(). get_final_response() reads the rest and gives the whole response."""

    def __init__(self, events, text_format=None):
        self._source, self._format, self._last = events, text_format, None
        self._events = self._read_all()

    def _read_all(self):
        for e in self._source:
            self._last = getattr(e, "response", None) or self._last
            yield e

    def __iter__(self):
        yield from self._events

    def until_done(self):
        for _ in self._events:
            pass
        return self

    def get_final_response(self):
        self.until_done()
        if self._last is None:
            raise RuntimeError("Didn't receive a `response.completed` event.")
        return _parsed_response(M.ParsedResponse(**self._last.to_dict()), self._format)

    def close(self):
        self._source.close()


def _parsed_response(response, text_format):
    if text_format and response.output_text:
        response.output_parsed = _read(text_format, response.output_text)
    return response


class Responses(_Resource):
    _calls, _opens, _names, route = ("create", "parse"), ("stream",), RESPONSES, "/responses"

    def _create(self, kw):
        if isinstance(kw.get("input"), (list, tuple)):
            kw["input"] = [_plain(x) for x in kw["input"]]
        if kw.get("stream"):
            return kw, lambda r: Stream(lambda e: M.ResponseStreamEvent(**e), r)
        return kw, lambda r: M.Response(**r.json())

    @staticmethod
    def _formatted(kw):
        form = kw.pop("text_format", None)
        if form:
            kw["text"] = {**(kw.get("text") or {}), "format": {"type": "json_schema", "name": form.__name__, "schema": json_schema(form), "strict": True}}
        return form

    def _parse(self, kw):
        form = self._formatted(kw)
        return self._create(kw)[0], lambda r: _parsed_response(M.ParsedResponse(**r.json()), form)

    def create(self, **kw):
        return self._result("create", kw)

    def parse(self, **kw):
        """create() with a pydantic class as text_format: output_parsed is an object of the class."""
        return self._result("parse", kw)

    def stream(self, **kw):
        form = self._formatted(kw)
        return _Manager(lambda: ResponseStream(self.create(**dict(kw, stream=True)), form))


class Embeddings(_Resource):
    _names, route = EMBEDDINGS, "/embeddings"

    def _create(self, kw):
        if kw.get("input") is None:
            raise TypeError("Embeddings.create() missing 1 required keyword-only argument: 'input'")
        return kw, lambda r: M.CreateEmbeddingResponse(**r.json())

    def create(self, **kw):
        """The vectors of a text or of a list of texts: response.data[i].embedding"""
        return self._result("create", kw)


class Chat:
    def __init__(self, client):
        self.completions = Completions(client)


class Client:
    """What all clients share. _where names the parameters of a call that choose the target, not the content of the request."""
    _where = ()

    def __init__(self):
        self.chat, self.responses, self.embeddings = Chat(self), Responses(self), Embeddings(self)

    @property
    def beta(self):
        """The older place of parse() and stream(): client.beta.chat.completions"""
        return self

    def _send(self, route, body, where, query, headers):
        raise NotImplementedError

    def close(self):
        """Nothing to close in the practice kernel."""

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


class OpenAI(Client):
    """A client for an address that speaks the API of OpenAI, for example the URL of a deployment in SAP AI Core."""

    def __init__(self, *, api_key=None, organization=None, project=None, base_url=None, timeout=None, max_retries=2, default_headers=None,
                 default_query=None, **_):
        super().__init__()
        self.api_key = api_key or os.environ.get("OPENAI_API_KEY")
        if not self.api_key:
            raise OpenAIError("The api_key client option must be set either by passing api_key to the client or by setting the OPENAI_API_KEY environment variable")
        self.base_url = (base_url or os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
        self.default_headers, self.default_query = dict(default_headers or {}), dict(default_query or {})

    def _auth(self):
        return {"Authorization": f"Bearer {self.api_key() if callable(self.api_key) else self.api_key}"}

    def _url(self, route, body):
        return self.base_url + route

    def _send(self, route, body, where, query, headers):
        query = {**self.default_query, **query}
        url = self._url(route, body) + ("?" + urlencode(query) if query else "")
        r = _mybtp.http("POST", url, {**self._auth(), "Content-Type": "application/json", **self.default_headers, **headers}, json.dumps(body), via="python-sdk")
        if not r["status"]:
            raise APIConnectionError()
        return HTTPResponse(r["status"], r.get("headers"), r.get("text"))


class AzureOpenAI(OpenAI):
    """The same for Azure: api-version in the address, the key in the header api-key, the deployment in the path."""

    def __init__(self, *, azure_endpoint=None, azure_deployment=None, api_version=None, api_key=None, azure_ad_token=None, azure_ad_token_provider=None,
                 base_url=None, default_query=None, **kw):
        api_version = api_version or os.environ.get("OPENAI_API_VERSION")
        if not api_version:
            raise ValueError("Must provide either the `api_version` argument or the `OPENAI_API_VERSION` environment variable")
        endpoint = azure_endpoint or os.environ.get("AZURE_OPENAI_ENDPOINT")
        if not base_url and not endpoint:
            raise ValueError("Must provide one of the `base_url` or `azure_endpoint` arguments, or the `AZURE_OPENAI_ENDPOINT` environment variable")
        self._token = azure_ad_token_provider or (lambda: azure_ad_token) if azure_ad_token or azure_ad_token_provider else None
        api_key = api_key or os.environ.get("AZURE_OPENAI_API_KEY")
        if not api_key and not self._token:
            raise OpenAIError("Missing credentials. Please pass one of `api_key`, `azure_ad_token`, `azure_ad_token_provider`, or the `AZURE_OPENAI_API_KEY` "
                              "or `AZURE_OPENAI_AD_TOKEN` environment variables.")
        self._endpoint, self._deployment = None if base_url else endpoint.rstrip("/"), azure_deployment
        super().__init__(api_key=api_key or "token", base_url=base_url or endpoint, default_query={"api-version": api_version, **(default_query or {})}, **kw)

    def _auth(self):
        return {"Authorization": f"Bearer {self._token()}"} if self._token else {"api-key": self.api_key}

    def _url(self, route, body):
        if not self._endpoint:
            return self.base_url + route
        return f"{self._endpoint}/openai/deployments/{self._deployment or body.get('model')}{route}"


class AsyncOpenAI(Async):
    def __init__(self, **kw):
        super().__init__(OpenAI(**kw))


class AsyncAzureOpenAI(Async):
    def __init__(self, **kw):
        super().__init__(AzureOpenAI(**kw))
