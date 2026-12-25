"""What all models have in common: invoke, batch and stream, tools, answers by a schema."""
import copy
import uuid

from ..messages import AIMessage, AIMessageChunk, BaseMessage, convert
from ..runnables import Runnable, RunnableBinding


listeners = []  # LangGraph puts a list in here while a node runs, to hear the answers of all models in it


def _tell(message):
    for heard in listeners:
        heard.append(message)
    return message


def pieces_of(message):
    """A whole answer as AIMessageChunks: its words, then the tool calls and the tokens. Other messages stay as they are."""
    if message.type != "ai" or isinstance(message, AIMessageChunk):
        yield message
        return
    words = message.content.split(" ") if isinstance(message.content, str) else [message.content]
    for i, w in enumerate(words):
        yield AIMessageChunk(w + " " if isinstance(w, str) and i < len(words) - 1 else w, id=message.id)
    yield AIMessageChunk("", id=message.id, tool_calls=message.tool_calls, usage_metadata=message.usage_metadata, response_metadata=message.response_metadata)


def to_messages(input):
    if hasattr(input, "to_messages"):
        return input.to_messages()
    if isinstance(input, str):
        return [convert(input)]
    if isinstance(input, BaseMessage):
        return [input]
    if isinstance(input, (list, tuple)):
        return [convert(m) for m in input]
    raise ValueError(f"Invalid input type {type(input)}. Must be a PromptValue, str, or list of BaseMessages.")


class LLMResult:
    """What generate() gives: a list of answers for each conversation, and llm_output with the tokens."""

    def __init__(self, generations, llm_output=None):
        self.generations, self.llm_output = generations, llm_output or {}


class ChatGeneration:
    def __init__(self, message):
        self.message, self.text, self.generation_info = message, message.text, message.response_metadata


class BaseChatModel(Runnable):
    """A subclass has _chat(messages), and _pieces(messages) when its service can stream. Settings of one call, for example
    temperature=0, are set on a copy of the model, so both can read them from self."""
    streams = True
    tools = tool_choice = stop = None
    model_kwargs = {}

    def _chat(self, messages):
        """The answer as an AIMessage."""
        raise NotImplementedError

    def _pieces(self, messages):
        """The answer as AIMessageChunks. Without streaming in the service: the words of the whole answer."""
        yield from pieces_of(self._chat(messages))

    def _tuned(self, settings):
        settings = {k: v for k, v in settings.items() if v is not None}
        if not settings:
            return self
        new = copy.copy(self)
        new.model_kwargs = dict(self.model_kwargs)
        for k, v in settings.items():
            if k in self.__dict__ or k in ("tools", "tool_choice", "stop"):
                setattr(new, k, v)
            else:
                new.model_kwargs[k] = v
        return new

    def invoke(self, input, config=None, *, stop=None, **kw):
        message = self._tuned({"stop": stop, **kw})._chat(to_messages(input))
        message.id = message.id or f"lc_run--{uuid.uuid4()}-0"
        return _tell(message)

    def stream(self, input, config=None, *, stop=None, **kw):
        run = f"lc_run--{uuid.uuid4()}"
        for piece in self._tuned({"stop": stop, **kw})._pieces(to_messages(input)):
            piece.id = piece.id or run
            yield _tell(piece)

    def transform(self, pieces, config=None, **kw):
        from ..utils.steps import last_of
        yield from self.stream(last_of(pieces), config, **kw)

    def generate(self, messages, stop=None, **kw):
        answers = [self.invoke(m, stop=stop, **kw) for m in messages]
        used = [a.usage_metadata or {} for a in answers]
        total = {name: sum(u.get(k, 0) for u in used) for name, k in (("prompt_tokens", "input_tokens"), ("completion_tokens", "output_tokens"), ("total_tokens", "total_tokens"))}
        return LLMResult([[ChatGeneration(a)] for a in answers], {"token_usage": total})

    def bind_tools(self, tools, *, tool_choice=None, strict=None, **kw):
        """The model with tools that it may ask for: the answer has tool_calls then."""
        from ..utils.function_calling import convert_to_openai_tool, openai_tool_choice
        made = [convert_to_openai_tool(t, strict=strict) for t in tools]
        choice = openai_tool_choice(tool_choice, made)
        return RunnableBinding(self, {"tools": made, **({"tool_choice": choice} if choice else {}), **kw})

    def _with_schema(self, schema, method=None, strict=None):
        """The model with the instruction to answer by the schema; each provider has its own way."""
        return self

    def with_structured_output(self, schema, *, method=None, include_raw=False, strict=None, **kw):
        """The answer as an object of a pydantic class, or as a dictionary for a TypedDict or a JSON schema."""
        from ..output_parsers import StructuredOutputParser
        return self._with_schema(schema, method, strict) | StructuredOutputParser(schema, include_raw)

    def get_num_tokens(self, text):
        import tiktoken
        return len(tiktoken.get_encoding("cl100k_base").encode(text))

    def get_num_tokens_from_messages(self, messages):
        return sum(self.get_num_tokens(m.text) + 4 for m in to_messages(messages)) + 3


class BaseLLM(Runnable):
    """A model that takes a text and gives a text. A subclass has _call(prompt)."""
    streams = True

    def _call(self, prompt, stop=None, **kw):
        raise NotImplementedError

    def invoke(self, input, config=None, *, stop=None, **kw):
        text = input.to_string() if hasattr(input, "to_string") else input if isinstance(input, str) else "\n".join(m.text for m in to_messages(input))
        return self._call(text, stop=stop, **kw)


LLM = BaseLLM
SimpleChatModel = BaseLanguageModel = BaseChatModel
LanguageModelInput = object
