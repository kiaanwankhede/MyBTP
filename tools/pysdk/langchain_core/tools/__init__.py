"""@tool and StructuredTool: name, description (docstring) and argument schema from type hints."""
import inspect
import json

from ..runnables import Runnable

_TYPES = {int: "integer", float: "number", str: "string", bool: "boolean", list: "array", dict: "object"}


class BaseTool(Runnable):
    name = ""
    description = ""

    def invoke(self, input, config=None, **kw):
        if isinstance(input, dict) and "args" in input and "name" in input:
            input = input["args"]
        if isinstance(input, str):
            try:
                input = json.loads(input)
            except ValueError:
                ps = list(self.args)
                input = {ps[0]: input} if ps else {}
        return self._run(**(input or {}))

    run = invoke


class StructuredTool(BaseTool):
    def __init__(self, func, name=None, description=None, return_direct=False):
        self.func = func
        self.name = name or func.__name__
        self.description = (description or inspect.getdoc(func) or "").strip()
        self.return_direct = return_direct
        sig = inspect.signature(func)
        self.args = {}
        self.required = []
        for p in sig.parameters.values():
            t = _TYPES.get(p.annotation, "string")
            self.args[p.name] = {"type": t, "title": p.name.replace("_", " ").title()}
            if p.default is inspect.Parameter.empty:
                self.required.append(p.name)

    @classmethod
    def from_function(cls, func, name=None, description=None, **kw):
        return cls(func, name, description)

    def _run(self, **kw):
        return self.func(**kw)

    def to_openai(self):
        return {"type": "function", "function": {"name": self.name, "description": self.description,
                                                 "parameters": {"type": "object", "properties": self.args, "required": self.required}}}

    def __call__(self, *a, **kw):
        return self.func(*a, **kw)

    def __repr__(self):
        return f"StructuredTool(name={self.name!r}, description={self.description[:80]!r})"


Tool = StructuredTool


def tool(*args, **kw):
    if args and callable(args[0]):
        return StructuredTool(args[0])

    def deco(f):
        return StructuredTool(f, name=args[0] if args and isinstance(args[0], str) else None, description=kw.get("description"))
    return deco


def to_openai_tool(t):
    if hasattr(t, "to_openai"):
        return t.to_openai()
    if callable(t):
        return StructuredTool(t).to_openai()
    return t
