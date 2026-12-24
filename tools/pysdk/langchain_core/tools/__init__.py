"""Tools: functions that a model may ask for. The name, the description (docstring) and the schema of the arguments come from the
function, from a class with _run, or from args_schema. The arguments are checked before the function runs."""
import inspect
import json
import typing

from _mybtp.model import NOTHING, Field, Model

from ..messages import ToolMessage
from ..runnables import Runnable
from ..utils.function_calling import google_docstring, schema_of, without_titles


class ToolException(Exception):
    """An error that the model should read: with handle_tool_error=True its text is the result of the tool."""


class InjectedToolArg:
    """Annotated[str, InjectedToolArg]: the program gives this argument, the model does not see it."""


class InjectedToolCallId(InjectedToolArg):
    """Annotated[str, InjectedToolCallId]: the ID of the tool call that runs."""


def _injected(hint):
    return any(x is InjectedToolArg or isinstance(x, InjectedToolArg) or isinstance(x, type) and issubclass(x, InjectedToolArg) for x in typing.get_args(hint)[1:])


class _Arguments(Model):
    """The arguments of a function as fields. Names that the function does not know are left out."""
    extra = "ignore"
    told = {}

    @classmethod
    def model_json_schema(cls):
        hints = typing.get_type_hints(cls, include_extras=True)
        fields, required = {}, []
        for name, (_, field) in cls._fields().items():
            if _injected(hints[name]):
                continue
            optional = field.default is not NOTHING
            fields[name] = {**({"default": field.default} if optional else {}), **({"description": cls.told[name]} if name in cls.told else {}),
                            **schema_of(hints[name]), "title": name.replace("_", " ").title()}
            if not optional:
                required.append(name)
        return {"description": cls.__doc__ or "", "properties": fields, **({"required": required} if required else {}), "title": cls.__name__, "type": "object"}


def _arguments_of(func, name, description, told=None):
    """The class of the arguments of a function, from its type hints."""
    hints, fields = typing.get_type_hints(func, include_extras=True), {"told": told or {}, "__doc__": description}
    notes = {}
    for p in inspect.signature(func).parameters.values():
        if p.name in ("self", "config", "run_manager", "callbacks") or p.kind in (p.VAR_POSITIONAL, p.VAR_KEYWORD):
            continue
        notes[p.name] = hints.get(p.name, typing.Any)
        if p.default is not p.empty:
            fields[p.name] = Field(p.default)
    return type(name, (_Arguments,), {**fields, "__annotations__": notes, "__module__": func.__module__})


class BaseTool(Runnable):
    """A tool as a class: name, description, and the method _run with type hints. args_schema: a pydantic class or a JSON schema."""
    name, description, args_schema = "", "", None
    return_direct, response_format, handle_tool_error = False, "content", False
    coroutine = None

    def __init__(self, **kw):
        self.__dict__.update(kw)
        if self.args_schema is None:
            self.args_schema = _arguments_of(self._run, self.name, self.description)

    # what the model gets
    def _schema(self):
        return self.args_schema if isinstance(self.args_schema, dict) else self.args_schema.model_json_schema()

    args = property(lambda self: self._schema().get("properties", {}))
    required = property(lambda self: self._schema().get("required", []))
    tool_call_schema = property(lambda self: self.args_schema)

    def get_input_schema(self, config=None):
        return self.args_schema

    def to_openai(self):
        parameters = {k: v for k, v in without_titles(self._schema()).items() if k != "description"}
        return {"type": "function", "function": {"name": self.name, "description": self.description, "parameters": parameters}}

    # running it
    def _arguments(self, input, call_id):
        """The arguments for the function: checked, and with the defaults of the schema."""
        if isinstance(input, str):
            names = list(self.args)
            if not names:
                return {}
            input = {names[0]: input}
        if isinstance(self.args_schema, dict):
            return dict(input or {})
        given = dict(input or {})
        for name, hint in typing.get_type_hints(self.args_schema, include_extras=True).items():
            if InjectedToolCallId in typing.get_args(hint):
                given[name] = call_id
        checked = self.args_schema.model_validate(given)
        names = self.args_schema._fields() if hasattr(self.args_schema, "_fields") else self.args_schema.model_fields
        return {k: getattr(checked, k) for k in names}

    def _run(self, *args, **kw):
        raise NotImplementedError

    async def _arun(self, *args, **kw):
        return self._run(*args, **kw)

    def _open(self, input):
        """The arguments of a tool call of a model, and its ID; or the plain arguments."""
        if isinstance(input, dict) and input.get("type") == "tool_call" and "args" in input:
            return input["args"], input.get("id")
        return input, None

    def _told(self, e):
        """The text for the model after an error, if the tool is made that way."""
        how = self.handle_tool_error
        if not how or not isinstance(e, ToolException):
            raise e
        return how(e) if callable(how) else how if isinstance(how, str) else str(e) or "Tool execution error"

    def _result(self, out, call_id, status="success"):
        artifact = None
        if self.response_format == "content_and_artifact" and status == "success":
            if not isinstance(out, tuple) or len(out) != 2:
                raise ValueError("Since response_format='content_and_artifact' a two-tuple of the message content and raw tool output is expected. "
                                 f"Instead, generated response is of type: {type(out)}.")
            out, artifact = out
        if call_id is None or isinstance(out, ToolMessage):
            return out
        if not isinstance(out, str) and not (isinstance(out, list) and out and all(isinstance(x, dict) and "type" in x for x in out)):
            try:
                out = json.dumps(out, ensure_ascii=False)
            except TypeError:
                out = str(out)
        return ToolMessage(out, name=self.name, tool_call_id=call_id, artifact=artifact, status=status)

    def invoke(self, input, config=None, **kw):
        input, call_id = self._open(input)
        arguments = self._arguments(input, call_id)
        try:
            return self._result(self._run(**arguments), call_id)
        except ToolException as e:
            return self._result(self._told(e), call_id, "error")

    async def ainvoke(self, input, config=None, **kw):
        if self.coroutine is None and type(self)._arun is BaseTool._arun:
            return self.invoke(input, config)
        input, call_id = self._open(input)
        arguments = self._arguments(input, call_id)
        try:
            return self._result(await self._arun(**arguments), call_id)
        except ToolException as e:
            return self._result(self._told(e), call_id, "error")

    def run(self, tool_input, **kw):
        return self.invoke(tool_input)

    async def arun(self, tool_input, **kw):
        return await self.ainvoke(tool_input)

    def __repr__(self):
        schema = self.args_schema if isinstance(self.args_schema, dict) else f"<class '{self.args_schema.__module__}.{self.args_schema.__name__}'>"
        func = getattr(self, "func", None) or self.coroutine
        return f"{type(self).__name__}(name={self.name!r}, description={self.description!r}, args_schema={schema}" + (f", func={func!r})" if func else ")")


class StructuredTool(BaseTool):
    """A function as a tool."""

    def __init__(self, func=None, name=None, description=None, args_schema=None, coroutine=None, parse_docstring=False, **kw):
        if inspect.iscoroutinefunction(func):
            func, coroutine = None, func
        source, told = func or coroutine, {}
        name, text = name or source.__name__, inspect.getdoc(source) or ""
        if parse_docstring:
            text, told = google_docstring(text)
        description = (description or text or (args_schema.__doc__ if isinstance(args_schema, type) else None) or "").strip()
        if not description:
            raise ValueError("Function must have a docstring if description not provided.")
        super().__init__(func=func, coroutine=coroutine, name=name, description=description, args_schema=args_schema or _arguments_of(source, name, description, told), **kw)

    @classmethod
    def from_function(cls, func=None, coroutine=None, name=None, description=None, return_direct=False, args_schema=None, infer_schema=True, **kw):
        return cls(func, name, description, args_schema, coroutine, return_direct=return_direct, **kw)

    def _run(self, **kw):
        if self.func is None:
            raise NotImplementedError("StructuredTool does not support sync invocation.")
        return self.func(**kw)

    async def _arun(self, **kw):
        return await self.coroutine(**kw) if self.coroutine else self.func(**kw)


class Tool(StructuredTool):
    """A function with one text as its argument: Tool(name="search", func=search, description="...")"""

    def __init__(self, name=None, func=None, description=None, **kw):
        super().__init__(func, name, description, args_schema={"properties": {"__arg1": {"title": "__arg1", "type": "string"}}, "required": ["__arg1"], "type": "object"}, **kw)

    def _run(self, *args, **kw):
        return self.func(*args, *kw.values())


def tool(*args, description=None, return_direct=False, args_schema=None, infer_schema=True, response_format="content", parse_docstring=False, **kw):
    """@tool, @tool("name") or @tool(args_schema=..., return_direct=True, parse_docstring=True)"""
    def made(func, name=None):
        return StructuredTool(func, name, description, args_schema, return_direct=return_direct, response_format=response_format, parse_docstring=parse_docstring)
    if args and callable(args[0]):
        return made(args[0])
    if len(args) == 2:
        return made(args[1], args[0])
    return lambda func: made(func, args[0] if args else None)


def render_text_description(tools):
    """A line for each tool: name, parameters and description."""
    return "\n".join(f"{t.name}{inspect.signature(t.func or t.coroutine) if getattr(t, 'func', None) or t.coroutine else ''} - {t.description}" for t in tools)


def to_openai_tool(t):
    from ..utils.function_calling import convert_to_openai_tool
    return convert_to_openai_tool(t)
