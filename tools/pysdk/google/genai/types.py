"""Request and response types of Gemini. Every class takes its fields as keywords, in snake_case or camelCase; to_dict() gives
the JSON of the API: camelCase, without the fields that are not set."""
import base64
import inspect
import json
import typing
from enum import Enum


def _snake(k):
    return "".join("_" + c.lower() if c.isupper() else c for c in str(k)).lstrip("_")


def _camel(k):
    head, *rest = str(k).split("_")
    return head + "".join(w[:1].upper() + w[1:] for w in rest)


def dump(v):
    """A value as JSON data: types as dictionaries, enums as their value, bytes as base64 text."""
    if isinstance(v, Model):
        return v.to_dict()
    if isinstance(v, Enum):
        return v.value
    if isinstance(v, (bytes, bytearray)):
        return base64.b64encode(bytes(v)).decode()
    if isinstance(v, dict):
        return {k: dump(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [dump(x) for x in v]
    return v


class Model:
    fields = ()
    nested = {}  # field -> class of its value (or of the items of a list)

    def __init__(self, **kw):
        for k in self.fields:
            setattr(self, k, None)
        for k, v in kw.items():
            name = _snake(k)
            if name not in self.fields:
                raise ValueError(f"1 validation error for {type(self).__name__}\n{k}\n  Extra inputs are not permitted "
                                 f"[type=extra_forbidden, input_value={v!r}, input_type={type(v).__name__}]")
            setattr(self, name, self._typed(name, v))

    @classmethod
    def _typed(cls, name, v):
        c = cls.nested.get(name)
        if c is None or v is None:
            return v
        if issubclass(c, Enum):
            return c(v) if v in list(c) else v
        if isinstance(v, list):
            return [c.make(x) if isinstance(x, dict) else x for x in v]
        return c.make(v) if isinstance(v, dict) else v

    @classmethod
    def make(cls, d):
        """The type from JSON data of the API; fields that this practice build doesn't know are left out."""
        return cls(**{k: v for k, v in d.items() if _snake(k) in cls.fields})

    def to_dict(self):
        return {_camel(k): dump(getattr(self, k)) for k in self.fields if getattr(self, k) is not None}

    def model_dump(self, exclude_none=False, **kw):
        def plain(v):
            if isinstance(v, Model):
                return v.model_dump(exclude_none=exclude_none)
            return [plain(x) for x in v] if isinstance(v, list) else v
        return {k: plain(getattr(self, k)) for k in self.fields if not (exclude_none and getattr(self, k) is None)}

    def model_dump_json(self, indent=None, exclude_none=False, **kw):
        return json.dumps(dump(self.model_dump(exclude_none=exclude_none)), indent=indent)

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={getattr(self, k)!r}' for k in self.fields if getattr(self, k) is not None)})"

    def __eq__(self, other):
        return type(self) is type(other) and self.to_dict() == other.to_dict()


class Type(str, Enum):
    STRING = "STRING"
    NUMBER = "NUMBER"
    INTEGER = "INTEGER"
    BOOLEAN = "BOOLEAN"
    ARRAY = "ARRAY"
    OBJECT = "OBJECT"


class ThinkingLevel(str, Enum):
    MINIMAL = "MINIMAL"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class FunctionCallingConfigMode(str, Enum):
    AUTO = "AUTO"
    ANY = "ANY"
    NONE = "NONE"


class FinishReason(str, Enum):
    STOP = "STOP"
    MAX_TOKENS = "MAX_TOKENS"
    SAFETY = "SAFETY"
    RECITATION = "RECITATION"
    MALFORMED_FUNCTION_CALL = "MALFORMED_FUNCTION_CALL"
    OTHER = "OTHER"


class Schema(Model):
    fields = ("type", "title", "description", "properties", "required", "items", "enum", "format", "nullable", "minimum", "maximum",
              "min_items", "max_items", "any_of", "default", "example", "property_ordering")


class Blob(Model):
    fields = ("data", "mime_type", "display_name")

    @classmethod
    def make(cls, d):
        blob = super().make(d)
        if isinstance(blob.data, str):
            blob.data = base64.b64decode(blob.data)
        return blob


class FileData(Model):
    fields = ("file_uri", "mime_type", "display_name")


class FunctionCall(Model):
    fields = ("id", "args", "name")


class FunctionResponse(Model):
    fields = ("id", "name", "response")


class Part(Model):
    fields = ("text", "inline_data", "file_data", "function_call", "function_response", "thought", "thought_signature")
    nested = {"inline_data": Blob, "file_data": FileData, "function_call": FunctionCall, "function_response": FunctionResponse}

    @classmethod
    def from_text(cls, *, text):
        return cls(text=text)

    @classmethod
    def from_bytes(cls, *, data, mime_type):
        return cls(inline_data=Blob(data=data, mime_type=mime_type))

    @classmethod
    def from_uri(cls, *, file_uri, mime_type=None):
        return cls(file_data=FileData(file_uri=file_uri, mime_type=mime_type))

    @classmethod
    def from_function_call(cls, *, name, args):
        return cls(function_call=FunctionCall(name=name, args=args))

    @classmethod
    def from_function_response(cls, *, name, response):
        return cls(function_response=FunctionResponse(name=name, response=response))


class Content(Model):
    fields = ("parts", "role")
    nested = {"parts": Part}


def as_part(x):
    if isinstance(x, Part):
        return x
    if isinstance(x, str):
        return Part(text=x)
    if isinstance(x, dict):
        return Part(**x)
    raise ValueError(f"Unsupported content part type: {type(x)}")


class UserContent(Content):
    def __init__(self, parts=None, role="user"):
        super().__init__(role=role, parts=[as_part(p) for p in (parts if isinstance(parts, (list, tuple)) else [parts])])


class ModelContent(Content):
    def __init__(self, parts=None, role="model"):
        super().__init__(role=role, parts=[as_part(p) for p in (parts if isinstance(parts, (list, tuple)) else [parts])])


_NAMES = {int: "INTEGER", float: "NUMBER", str: "STRING", bool: "BOOLEAN", dict: "OBJECT", list: "ARRAY", tuple: "ARRAY"}


def _schema(annotation):
    """The schema of a type hint: str, int, list[str], Literal["a", "b"], a pydantic class ..."""
    origin, args = typing.get_origin(annotation), typing.get_args(annotation)
    if hasattr(annotation, "model_json_schema"):
        return annotation.model_json_schema()
    if origin is typing.Literal:
        return {"type": "STRING", "enum": list(args)}
    if origin in (list, tuple):
        return {"type": "ARRAY", "items": _schema(args[0] if args else str)}
    if origin is dict:
        return {"type": "OBJECT"}
    real = [a for a in args if a is not type(None)]
    if origin is not None and len(real) < len(args):  # Optional[...]
        return {**_schema(real[0]), "nullable": True}
    return {"type": _NAMES.get(annotation, "STRING")}


class FunctionDeclaration(Model):
    fields = ("name", "description", "parameters", "parameters_json_schema", "response", "response_json_schema")

    @classmethod
    def from_callable(cls, *, callable, client=None, **kw):
        """The declaration of a Python function: its name, its docstring and the type hints of its parameters."""
        hints = typing.get_type_hints(callable)
        params = inspect.signature(callable).parameters.values()
        parameters = {"type": "OBJECT", "properties": {p.name: _schema(hints.get(p.name, str)) for p in params},
                      "required": [p.name for p in params if p.default is inspect.Parameter.empty]} if params else None
        return cls(name=callable.__name__, description=inspect.getdoc(callable) or "", parameters=parameters)


class Tool(Model):
    fields = ("function_declarations", "google_search", "code_execution", "url_context")
    nested = {"function_declarations": FunctionDeclaration}


class FunctionCallingConfig(Model):
    fields = ("mode", "allowed_function_names")


class ToolConfig(Model):
    fields = ("function_calling_config",)
    nested = {"function_calling_config": FunctionCallingConfig}


class ThinkingConfig(Model):
    fields = ("include_thoughts", "thinking_budget", "thinking_level")


class AutomaticFunctionCallingConfig(Model):
    fields = ("disable", "maximum_remote_calls", "ignore_call_history")


class SafetySetting(Model):
    fields = ("category", "threshold", "method")


class GenerateContentConfig(Model):
    fields = ("system_instruction", "temperature", "top_p", "top_k", "candidate_count", "max_output_tokens", "stop_sequences",
              "response_logprobs", "logprobs", "presence_penalty", "frequency_penalty", "seed", "response_mime_type", "response_schema",
              "response_json_schema", "safety_settings", "tools", "tool_config", "labels", "cached_content", "response_modalities",
              "media_resolution", "audio_timestamp", "automatic_function_calling", "thinking_config", "http_options")
    nested = {"tool_config": ToolConfig, "thinking_config": ThinkingConfig, "automatic_function_calling": AutomaticFunctionCallingConfig,
              "safety_settings": SafetySetting}


class EmbedContentConfig(Model):
    fields = ("task_type", "title", "output_dimensionality", "mime_type", "auto_truncate", "http_options")


class ContentEmbeddingStatistics(Model):
    fields = ("truncated", "token_count")


class ContentEmbedding(Model):
    fields = ("values", "statistics")
    nested = {"statistics": ContentEmbeddingStatistics}


class EmbedContentResponse(Model):
    fields = ("embeddings",)
    nested = {"embeddings": ContentEmbedding}


class Candidate(Model):
    fields = ("content", "finish_reason", "finish_message", "avg_logprobs", "index", "safety_ratings")
    nested = {"content": Content, "finish_reason": FinishReason}


class GenerateContentResponseUsageMetadata(Model):
    fields = ("candidates_token_count", "prompt_token_count", "thoughts_token_count", "total_token_count")


class GenerateContentResponse(Model):
    fields = ("candidates", "usage_metadata", "model_version", "response_id", "automatic_function_calling_history", "parsed")
    nested = {"candidates": Candidate, "usage_metadata": GenerateContentResponseUsageMetadata}

    @property
    def parts(self):
        first = (self.candidates or [None])[0]
        return (first.content.parts or None) if first and first.content else None

    @property
    def text(self):
        """The text of the first candidate without its thoughts; None when it has only function calls."""
        texts = [p.text for p in (self.parts or []) if p.text is not None and not p.thought]
        return "".join(texts) if texts else None

    @property
    def function_calls(self):
        return [p.function_call for p in (self.parts or []) if p.function_call] or None
