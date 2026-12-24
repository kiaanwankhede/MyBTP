"""The answer of a model as a text, as JSON, or as an object."""
import json
import re

from ..exceptions import OutputParserException
from ..runnables import Runnable
from ..utils.steps import last_of

HELP = "\nFor troubleshooting, visit: https://docs.langchain.com/oss/python/langchain/errors/OUTPUT_PARSING_FAILURE "


def _text(x):
    return x.text if hasattr(x, "content") else str(x)


class BaseOutputParser(Runnable):
    """A subclass has parse(text)."""

    def parse(self, text):
        raise NotImplementedError

    def invoke(self, input, config=None, **kw):
        return self.parse(_text(input))

    def get_format_instructions(self):
        raise NotImplementedError


class StrOutputParser(BaseOutputParser):
    """The text of the answer. In a stream every piece goes on at once."""

    def parse(self, text):
        return text

    def transform(self, pieces, config=None, **kw):
        for p in pieces:
            yield _text(p)

    def __repr__(self):
        return "StrOutputParser()"


def parse_json(text):
    """The JSON in a text, also when it stands in a code block or between other words."""
    block = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    for t in [block.group(1)] if block else [text, *re.findall(r"(\{.*\}|\[.*\])", text, re.S)[:1]]:
        try:
            return json.loads(t)
        except ValueError:
            pass
    raise OutputParserException(f"Invalid json output: {text}{HELP}", llm_output=text)


class JsonOutputParser(BaseOutputParser):
    """The JSON of an answer as a dictionary. pydantic_object: the class that describes it, for the format instructions."""

    def __init__(self, pydantic_object=None, **_):
        self.pydantic_object = pydantic_object

    def parse(self, text):
        return parse_json(text)

    def _schema(self):
        return {k: v for k, v in self.pydantic_object.model_json_schema().items() if k not in ("title", "type")}

    def get_format_instructions(self):
        if self.pydantic_object is None:
            return "Return a JSON object."
        return f"Answer only with a JSON object that fits this JSON schema:\n```\n{json.dumps(self._schema(), ensure_ascii=False)}\n```"


class PydanticOutputParser(JsonOutputParser):
    """The JSON of an answer as an object of a pydantic class."""

    def parse(self, text):
        data = parse_json(text)
        try:
            return self.pydantic_object.model_validate(data)
        except ValueError as e:
            name = self.pydantic_object.__name__
            raise OutputParserException(f"Failed to parse {name} from completion {json.dumps(data)}. Got: {e}{HELP}", llm_output=text) from e


class StructuredOutputParser(Runnable):
    """The end of model.with_structured_output(schema): the arguments of the tool call, or the JSON of the answer, as an object of
    the pydantic class (a dictionary for other schemas)."""

    def __init__(self, schema, include_raw=False):
        self.schema, self.include_raw = schema, include_raw

    def _parse(self, message):
        calls = getattr(message, "tool_calls", None)
        data = calls[0]["args"] if calls else parse_json(_text(message))
        return self.schema(**data) if hasattr(self.schema, "model_json_schema") else data

    def invoke(self, input, config=None, **kw):
        if not self.include_raw:
            return self._parse(input)
        try:
            return {"raw": input, "parsed": self._parse(input), "parsing_error": None}
        except ValueError as e:
            return {"raw": input, "parsed": None, "parsing_error": e}


class CommaSeparatedListOutputParser(BaseOutputParser):
    def parse(self, text):
        return [x.strip().strip('"') for x in text.split(",") if x.strip()]

    def get_format_instructions(self):
        return "Your response should be a list of comma separated values, eg: `foo, bar, baz` or `foo,bar,baz`"


class JsonOutputToolsParser(Runnable):
    """The tool calls of an answer: [{"type": name, "args": {...}, "id": ...}]"""

    def __init__(self, first_tool_only=False, return_id=False, **_):
        self.first_tool_only, self.return_id = first_tool_only, return_id

    def _calls(self, message):
        return [{"type": t["name"], "args": t["args"], **({"id": t["id"]} if self.return_id else {})} for t in message.tool_calls]

    def invoke(self, input, config=None, **kw):
        out = self._calls(input)
        return (out[0] if out else None) if self.first_tool_only else out

    def transform(self, pieces, config=None, **kw):
        yield self.invoke(last_of(pieces))


class PydanticToolsParser(JsonOutputToolsParser):
    """The arguments of the tool calls as objects of their pydantic classes."""

    def __init__(self, tools, first_tool_only=False, **_):
        super().__init__(first_tool_only)
        self.tools = {t.__name__: t for t in tools}

    def _calls(self, message):
        return [self.tools[t["name"]](**t["args"]) for t in message.tool_calls]
