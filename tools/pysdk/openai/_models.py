"""The objects of an answer: known fields in the order of the library (None without a value), then what the service sent on top."""
import json


class BaseModel:
    fields = {}  # name -> class of the objects in this field, None for plain values

    def __init__(self, **data):
        self.__dict__["_given"] = set(data)
        for name in [*self.fields, *(k for k in data if k not in self.fields)]:
            self.__dict__[name] = _build(self.fields.get(name), data.get(name))

    def __setattr__(self, name, value):
        self.__dict__[name] = value
        self._given.add(name)

    def _items(self):
        return [(k, v) for k, v in self.__dict__.items() if not k.startswith("_")]

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={v!r}' for k, v in self._items())})"

    def __eq__(self, other):
        return type(self) is type(other) and self._items() == other._items()

    def model_dump(self, *, exclude_unset=False, exclude_none=False, exclude=None, **_):
        return {k: _plain(v, exclude_unset=exclude_unset, exclude_none=exclude_none) for k, v in self._items()
                if not (exclude_unset and k not in self._given) and not (exclude_none and v is None) and k not in (exclude or ())}

    def model_dump_json(self, *, indent=None, **how):
        return json.dumps(self.model_dump(**how), indent=indent, ensure_ascii=False, separators=None if indent else (",", ":"), default=str)

    def to_dict(self, *, exclude_unset=True, exclude_none=False, **_):
        """What the service sent. A message can go back into the next request like this."""
        return self.model_dump(exclude_unset=exclude_unset, exclude_none=exclude_none, exclude=("parsed",))

    def to_json(self, *, indent=2, exclude_unset=True, **_):
        return json.dumps(self.to_dict(exclude_unset=exclude_unset), indent=indent, ensure_ascii=False, default=str)


def _build(kind, v):
    if isinstance(v, list):
        return [_build(kind, x) for x in v]
    if not isinstance(v, dict) or kind is None:
        return v
    return (kind if isinstance(kind, type) else kind(v))(**v)


def _plain(v, **how):
    if isinstance(v, BaseModel):
        return v.model_dump(**how)
    if hasattr(v, "model_dump"):  # an object of a pydantic class, for example message.parsed
        return v.model_dump()
    if isinstance(v, list):
        return [_plain(x, **how) for x in v]
    return v


def _model(name, *plain, base=BaseModel, **objects):
    """A class: its plain fields and the ones that hold other objects, in the order in which they are written."""
    return type(name, (base,), {"fields": dict({k: None for k in plain}, **objects), "__module__": "openai.types"})


def _ordered(cls, *names):
    cls.fields = {n: cls.fields.get(n) for n in names}
    return cls


# chat completions
Function = _model("Function", "arguments", "name")
ChatCompletionMessageFunctionToolCall = _ordered(_model("ChatCompletionMessageFunctionToolCall", "id", "type", function=Function), "id", "function", "type")
ChatCompletionMessage = _model("ChatCompletionMessage", "content", "refusal", "role", "annotations", "audio", "function_call",
                               tool_calls=ChatCompletionMessageFunctionToolCall)
Choice = _model("Choice", "finish_reason", "index", "logprobs", message=ChatCompletionMessage)
CompletionTokensDetails = _model("CompletionTokensDetails", "accepted_prediction_tokens", "audio_tokens", "reasoning_tokens", "rejected_prediction_tokens")
PromptTokensDetails = _model("PromptTokensDetails", "audio_tokens", "cached_tokens")
CompletionUsage = _model("CompletionUsage", "completion_tokens", "prompt_tokens", "total_tokens", completion_tokens_details=CompletionTokensDetails,
                         prompt_tokens_details=PromptTokensDetails)
ChatCompletion = _ordered(_model("ChatCompletion", choices=Choice, usage=CompletionUsage), "id", "choices", "created", "model", "object", "service_tier",
                          "system_fingerprint", "usage")
# the same with the parsed answer
ParsedFunction = _model("ParsedFunction", "arguments", "name", "parsed_arguments")
ParsedFunctionToolCall = _ordered(_model("ParsedFunctionToolCall", function=ParsedFunction), "id", "function", "type")
ParsedChatCompletionMessage = _model("ParsedChatCompletionMessage", "content", "refusal", "role", "annotations", "audio", "function_call", "parsed",
                                     tool_calls=ParsedFunctionToolCall)
ParsedChoice = _model("ParsedChoice", "finish_reason", "index", "logprobs", message=ParsedChatCompletionMessage)
ParsedChatCompletion = _ordered(_model("ParsedChatCompletion", choices=ParsedChoice, usage=CompletionUsage), *ChatCompletion.fields)
# its stream
ChoiceDeltaToolCallFunction = _model("ChoiceDeltaToolCallFunction", "arguments", "name")
ChoiceDeltaToolCall = _ordered(_model("ChoiceDeltaToolCall", function=ChoiceDeltaToolCallFunction), "index", "id", "function", "type")
ChoiceDelta = _model("ChoiceDelta", "content", "function_call", "refusal", "role", tool_calls=ChoiceDeltaToolCall)
ChunkChoice = _ordered(_model("Choice", delta=ChoiceDelta), "delta", "finish_reason", "index", "logprobs")
ChatCompletionChunk = _ordered(_model("ChatCompletionChunk", choices=ChunkChoice, usage=CompletionUsage), *ChatCompletion.fields)
# embeddings
Embedding = _model("Embedding", "embedding", "index", "object")
Usage = _model("Usage", "prompt_tokens", "total_tokens")
CreateEmbeddingResponse = _ordered(_model("CreateEmbeddingResponse", data=Embedding, usage=Usage), "data", "model", "object", "usage")
# the Responses API
ResponseError = _model("ResponseError", "code", "message")
IncompleteDetails = _model("IncompleteDetails", "reason")
ResponseOutputText = _model("ResponseOutputText", "annotations", "text", "type", "logprobs")
ResponseOutputRefusal = _model("ResponseOutputRefusal", "refusal", "type")
Summary = _model("Summary", "text", "type")
ResponseOutputMessage = _ordered(_model("ResponseOutputMessage", content=lambda p: ResponseOutputRefusal if p.get("type") == "refusal" else ResponseOutputText),
                                 "id", "content", "role", "status", "type")
ResponseReasoningItem = _ordered(_model("ResponseReasoningItem", summary=Summary), "id", "summary", "type", "content", "encrypted_content", "status")
ResponseFunctionToolCall = _model("ResponseFunctionToolCall", "arguments", "call_id", "name", "type", "id", "status")
ResponseOutputItem = _model("ResponseOutputItem", "id", "type")
InputTokensDetails = _model("InputTokensDetails", "cached_tokens")
OutputTokensDetails = _model("OutputTokensDetails", "reasoning_tokens")
ResponseUsage = _ordered(_model("ResponseUsage", input_tokens_details=InputTokensDetails, output_tokens_details=OutputTokensDetails), "input_tokens",
                         "input_tokens_details", "output_tokens", "output_tokens_details", "total_tokens")
ITEMS = {"message": ResponseOutputMessage, "reasoning": ResponseReasoningItem, "function_call": ResponseFunctionToolCall}


class Response(BaseModel):
    """output is a list of reasoning, message and function_call items; output_text has the text of all messages."""
    fields = dict({k: None for k in ("id", "created_at")}, error=ResponseError, incomplete_details=IncompleteDetails, instructions=None, metadata=None,
                  model=None, object=None, output=lambda item: ITEMS.get(item.get("type"), ResponseOutputItem), parallel_tool_calls=None, temperature=None,
                  tool_choice=None, tools=None, top_p=None, background=None, conversation=None, max_output_tokens=None, max_tool_calls=None,
                  previous_response_id=None, prompt=None, prompt_cache_key=None, reasoning=None, safety_identifier=None, service_tier=None, status=None,
                  text=None, top_logprobs=None, truncation=None, usage=ResponseUsage, user=None)

    @property
    def output_text(self):
        return "".join(p.text for item in self.output or [] if item.type == "message" for p in item.content if p.type == "output_text")


class ParsedResponse(Response):
    output_parsed = None  # an object of the class that text_format named


class ResponseStreamEvent(BaseModel):
    """One event of a streamed response: event.type tells what happened, for example response.output_text.delta with event.delta."""
    fields = {"type": None, "sequence_number": None, "response": Response, "item": Response.fields["output"]}

    def __init__(self, **data):
        super().__init__(**data)
        for name in ("response", "item"):
            if name not in data:
                del self.__dict__[name]
