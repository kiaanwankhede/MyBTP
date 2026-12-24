import copy

from ..messages import AIMessage, AIMessageChunk, BaseMessage, convert
from ..runnables import Runnable


def to_messages(input):
    if hasattr(input, "to_messages"):
        return input.to_messages()
    if isinstance(input, str):
        return [convert(input)]
    if isinstance(input, BaseMessage):
        return [input]
    if isinstance(input, (list, tuple)):
        return [convert(m) for m in input]
    if isinstance(input, dict) and "messages" in input:
        return [convert(m) for m in input["messages"]]
    raise ValueError(f"Invalid input type {type(input)}. Must be a PromptValue, str, or list of BaseMessages.")


class BaseChatModel(Runnable):
    tools = None
    tool_choice = None

    def _chat(self, messages):
        """Return an AIMessage for a list of messages."""
        raise NotImplementedError

    def invoke(self, input, config=None, stop=None, **kw):
        return self._chat(to_messages(input))

    def stream(self, input, config=None, **kw):
        m = self.invoke(input, config)
        words = m.content.split(" ")
        for i, w in enumerate(words):
            yield AIMessageChunk(w + (" " if i < len(words) - 1 else ""))

    def bind_tools(self, tools, tool_choice=None, **kw):
        from ..utils.function_calling import convert_to_openai_tool, openai_tool_choice
        c = copy.copy(self)
        c.tools = [convert_to_openai_tool(t) for t in tools]
        c._tool_objs = list(tools)
        c.tool_choice = openai_tool_choice(tool_choice, c.tools)
        return c

    def _with_schema(self, schema, method=None, strict=None):
        """The model with the instruction to answer by the schema; each provider has its own way."""
        return self

    def with_structured_output(self, schema, *, method=None, include_raw=False, strict=None, **kw):
        from ..output_parsers import StructuredOutputParser
        return self._with_schema(schema, method, strict) | StructuredOutputParser(schema, include_raw)

    def predict(self, text):
        return self.invoke(text).content

    def __call__(self, messages):
        return self.invoke(messages)


BaseLanguageModel = BaseChatModel
LanguageModelInput = object
