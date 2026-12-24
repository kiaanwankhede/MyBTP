"""The Client of Google's Gen AI SDK, with the deployments of SAP AI Core behind it: models.generate_content (Python functions as
tools are called by themselves), generate_content_stream, embed_content, and chats that remember the conversation."""
import json

from _mybtp import Async
from google.genai import errors, types

from ...core.proxy_clients import get_proxy_client

OUTSIDE = ("system_instruction", "tools", "tool_config", "safety_settings", "labels", "cached_content")  # not in generationConfig
NOT_SENT = ("automatic_function_calling", "http_options", "response_schema")
MAX_REMOTE_CALLS = 10


def _contents(contents):
    """Text, parts and Content objects in any mix, as the list of Content objects that the API wants."""
    out, loose = [], []
    for x in contents if isinstance(contents, (list, tuple)) else [contents]:
        content = x if isinstance(x, types.Content) else types.Content(**x) if isinstance(x, dict) and "parts" in x else None
        if content is None:
            loose.append(types.as_part(x))
            continue
        if loose:
            out.append(types.UserContent(loose))
            loose = []
        out.append(content)
    if loose:
        out.append(types.UserContent(loose))
    if not out:
        raise ValueError("contents are required.")
    return out


def _tools(tools):
    """The tools as the API wants them, and the Python functions among them by name."""
    functions = {t.__name__: t for t in tools if callable(t)}
    out = [types.dump(t) for t in tools if not callable(t)]
    if functions:
        declared = [types.FunctionDeclaration.from_callable(callable=f).to_dict() for f in functions.values()]
        out.append({"functionDeclarations": declared})
    return out, functions


class Models:
    def __init__(self, proxy_client):
        self._proxy = proxy_client

    def _send(self, model, verb, body, stream=False):
        if not model:
            raise ValueError("model is required.")
        d = self._proxy.select_deployment(model_name=model)
        st, js = (self._proxy.stream if stream else self._proxy.post)(f"{d.url}/models/{d.model_name or model}:{verb}", body)
        if st >= 400:
            raise (errors.ServerError if st >= 500 else errors.ClientError)(st, js)
        return js

    @staticmethod
    def _body(contents, config):
        body = {"contents": [c.to_dict() for c in contents]}
        if config.system_instruction is not None:
            parts = [p for c in _contents(config.system_instruction) for p in c.parts]
            body["systemInstruction"] = {"parts": [types.dump(p) for p in parts]}
        body.update({k: v for k, v in config.to_dict().items() if k in ("toolConfig", "safetySettings", "labels", "cachedContent")})
        settings = types.GenerateContentConfig(**{k: getattr(config, k) for k in config.fields if k not in OUTSIDE + NOT_SENT}).to_dict()
        schema = config.response_schema
        if schema is not None:
            settings["responseSchema"] = schema.model_json_schema() if hasattr(schema, "model_json_schema") else types.dump(schema)
        if settings:
            body["generationConfig"] = settings
        return body

    @staticmethod
    def _parsed(response, config):
        """The answer as an object when the request had a schema."""
        schema = config.response_schema if config.response_schema is not None else config.response_json_schema
        if schema is not None and response.text:
            data = json.loads(response.text)
            response.parsed = schema(**data) if isinstance(schema, type) else data
        return response

    def generate_content(self, *, model, contents, config=None):
        config = types.GenerateContentConfig(**config) if isinstance(config, dict) else config or types.GenerateContentConfig()
        history = _contents(contents)
        body = self._body(history, config)
        tools, functions = _tools(config.tools or [])
        if tools:
            body["tools"] = tools
        auto = config.automatic_function_calling
        rounds = 0 if auto and auto.disable else (auto and auto.maximum_remote_calls) or MAX_REMOTE_CALLS
        response = types.GenerateContentResponse.make(self._send(model, "generateContent", body))
        while functions and rounds > 0 and response.function_calls and all(c.name in functions for c in response.function_calls):
            results = []
            for call in response.function_calls:
                try:
                    result = {"result": functions[call.name](**(call.args or {}))}
                except Exception as e:  # the model gets the error and can react to it
                    result = {"error": str(e)}
                results.append(types.Part.from_function_response(name=call.name, response=result))
            history += [response.candidates[0].content, types.Content(role="user", parts=results)]
            body["contents"] = [c.to_dict() for c in history]
            response = types.GenerateContentResponse.make(self._send(model, "generateContent", body))
            response.automatic_function_calling_history = list(history)
            rounds -= 1
        return self._parsed(response, config)

    def generate_content_stream(self, *, model, contents, config=None):
        config = types.GenerateContentConfig(**config) if isinstance(config, dict) else config or types.GenerateContentConfig()
        body = self._body(_contents(contents), config)
        tools, _ = _tools(config.tools or [])
        if tools:
            body["tools"] = tools
        for event in self._send(model, "streamGenerateContent", body, stream=True):
            yield types.GenerateContentResponse.make(event)

    def embed_content(self, *, model, contents, config=None):
        config = types.EmbedContentConfig(**config) if isinstance(config, dict) else config or types.EmbedContentConfig()
        texts = [x if isinstance(x, str) else "".join(p.text or "" for c in _contents(x) for p in c.parts)
                 for x in (contents if isinstance(contents, (list, tuple)) else [contents])]
        extra = {k: v for k, v in {"task_type": config.task_type, "title": config.title}.items() if v}
        body = {"instances": [{"content": t, **extra} for t in texts]}
        if config.output_dimensionality:
            body["parameters"] = {"outputDimensionality": config.output_dimensionality}
        js = self._send(model, "predict", body)
        return types.EmbedContentResponse.make({"embeddings": [p["embeddings"] for p in js["predictions"]]})


class Chat:
    def __init__(self, models, model, config=None, history=None):
        self._models, self._model, self._config = models, model, config
        self._history = _contents(history) if history else []

    def get_history(self, curated=False):
        return list(self._history)

    def send_message(self, message, config=None):
        asked = self._history + _contents(message)
        response = self._models.generate_content(model=self._model, contents=asked, config=config or self._config)
        steps = response.automatic_function_calling_history or asked
        self._history = list(steps) + [response.candidates[0].content]
        return response

    def send_message_stream(self, message, config=None):
        asked = self._history + _contents(message)
        parts = []
        for chunk in self._models.generate_content_stream(model=self._model, contents=asked, config=config or self._config):
            parts += chunk.parts or []
            yield chunk
        self._history = asked + [types.Content(role="model", parts=parts)]


class Chats:
    def __init__(self, models):
        self._models = models

    def create(self, *, model, config=None, history=None):
        return Chat(self._models, model, config, history)


class AsyncChats:
    def __init__(self, chats):
        self._chats = chats

    def create(self, **kw):
        return Async(self._chats.create(**kw))


class AsyncClient:
    def __init__(self, client):
        self.models = Async(client.models)
        self.chats = AsyncChats(client.chats)


class Client:
    def __init__(self, proxy_client=None, http_options=None, **kw):
        self.models = Models(proxy_client or get_proxy_client())
        self.chats = Chats(self.models)
        self.aio = AsyncClient(self)
