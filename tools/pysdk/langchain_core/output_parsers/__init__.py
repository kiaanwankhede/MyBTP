import json
import re

from ..runnables import Runnable


def _text(x):
    return x.text if hasattr(x, "content") else str(x)


class StrOutputParser(Runnable):
    def invoke(self, input, config=None, **kw):
        return _text(input)

    def stream(self, input, config=None, **kw):
        yield _text(input)


class JsonOutputParser(Runnable):
    def __init__(self, pydantic_object=None):
        self.pydantic_object = pydantic_object

    def invoke(self, input, config=None, **kw):
        t = _text(input)
        m = re.search(r"```(?:json)?\s*(.*?)```", t, re.S)
        t = m.group(1) if m else t
        try:
            return json.loads(t)
        except ValueError:
            m = re.search(r"(\{.*\}|\[.*\])", t, re.S)
            if m:
                return json.loads(m.group(1))
            raise ValueError(f"Invalid json output: {t[:200]}")

    def get_format_instructions(self):
        return "Return a JSON object."


class PydanticOutputParser(JsonOutputParser):
    """The JSON of an answer as an object of a pydantic class."""

    def invoke(self, input, config=None, **kw):
        return self.pydantic_object(**super().invoke(input, config))

    def get_format_instructions(self):
        return ("The output should be a JSON object that conforms to this JSON schema:\n```\n" +
                json.dumps(self.pydantic_object.model_json_schema()) + "\n```")


class StructuredOutputParser(Runnable):
    """The end of model.with_structured_output(schema): the arguments of the tool call, or the JSON of the answer, as an object of
    the pydantic class (a dictionary for other schemas)."""

    def __init__(self, schema, include_raw=False):
        self.schema, self.include_raw = schema, include_raw

    def _parse(self, message):
        calls = getattr(message, "tool_calls", None)
        data = calls[0]["args"] if calls else JsonOutputParser().invoke(message)
        return self.schema(**data) if hasattr(self.schema, "model_json_schema") else data

    def invoke(self, input, config=None, **kw):
        if not self.include_raw:
            return self._parse(input)
        try:
            return {"raw": input, "parsed": self._parse(input), "parsing_error": None}
        except ValueError as e:
            return {"raw": input, "parsed": None, "parsing_error": e}


class CommaSeparatedListOutputParser(Runnable):
    def invoke(self, input, config=None, **kw):
        return [x.strip() for x in _text(input).split(",") if x.strip()]
