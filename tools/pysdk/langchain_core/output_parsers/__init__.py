import json
import re

from ..runnables import Runnable


def _text(x):
    return x.content if hasattr(x, "content") else str(x)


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


class CommaSeparatedListOutputParser(Runnable):
    def invoke(self, input, config=None, **kw):
        return [x.strip() for x in _text(input).split(",") if x.strip()]
