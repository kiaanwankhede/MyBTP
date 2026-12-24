"""Tools: functions that the model may ask for. The SDK describes them to the model, your program runs them."""
import inspect
import types
import typing
from enum import Enum
from typing import Any, Callable, Literal

from .base import ABCBaseModel, Field
from .multimodal_items import CacheControl


class FunctionObject(ABCBaseModel):
    """The description of a function. function is the Python function itself: it stays here and is not sent."""
    name: str
    description: str | None = None
    parameters: dict[str, Any] | None = None
    strict: bool | None = None
    function: Callable | None = Field(None, exclude=True)


class ChatCompletionTool(ABCBaseModel):
    type_: Literal["function"] = Field("function", alias="type")
    function: FunctionObject
    cache_control: CacheControl | None = None


class FunctionTool(ChatCompletionTool):
    """A tool with its Python function."""

    @staticmethod
    def from_function(func, *, name=None, description=None, strict=False):
        """Describes a Python function by its signature (types and defaults) and its docstring."""
        return FunctionTool(function=FunctionObject(name=name or func.__name__, description=description or _purpose(func), parameters=_parameters(func, strict),
                                                    strict=strict, function=func))

    def execute(self, **arguments):
        """Runs the function with the arguments of a tool call."""
        if not self.function.function:
            raise ValueError(f"The tool {self.function.name} has no Python function: pass function=... in FunctionObject.")
        return self.function.function(**arguments)

    async def aexecute(self, **arguments):
        """The same for functions that are declared with async def."""
        result = self.execute(**arguments)
        return await result if inspect.isawaitable(result) else result


def function_tool(*, name=None, description=None, strict=False):
    """The decorator @function_tool(): makes a FunctionTool from the function below it."""
    return lambda func: FunctionTool.from_function(func, name=name, description=description, strict=strict)


_JSON_TYPES = {str: "string", int: "integer", float: "number", bool: "boolean", list: "array", tuple: "array", dict: "object", type(None): "null"}


def python_type_to_json_type(python_type):
    """The JSON Schema type of a Python type, for example "integer" for int."""
    return _JSON_TYPES.get(typing.get_origin(python_type) or python_type, "string")


def _schema(t):
    """The JSON Schema of a type in a signature."""
    args = typing.get_args(t)
    if typing.get_origin(t) in (typing.Union, types.UnionType):
        rest = [a for a in args if a is not type(None)]
        return _schema(rest[0]) if len(rest) == 1 else {"anyOf": [_schema(a) for a in rest]}
    if typing.get_origin(t) is Literal:
        return {"type": python_type_to_json_type(type(args[0])), "enum": list(args)}
    if inspect.isclass(t) and issubclass(t, Enum):
        values = [m.value for m in t]
        return {"type": python_type_to_json_type(type(values[0])), "enum": values}
    out = {"type": python_type_to_json_type(t)}
    if out["type"] == "array" and args:
        out["items"] = _schema(args[0])
    return out


def _purpose(func):
    """The first paragraph of the docstring."""
    return " ".join((inspect.getdoc(func) or "").split("\n\n")[0].split()) or None


def _parameters(func, strict):
    hints = typing.get_type_hints(func)
    properties, required = {}, []
    for p in inspect.signature(func).parameters.values():
        if p.kind in (p.VAR_POSITIONAL, p.VAR_KEYWORD) or p.name == "self":
            continue
        properties[p.name] = _schema(hints.get(p.name, str))
        if p.default is p.empty or strict:  # strict mode wants every parameter in "required"
            required.append(p.name)
    return {"type": "object", "properties": properties, "required": required, "additionalProperties": False}
