"""Tools and schemas in the format of OpenAI: from @tool functions, plain functions, pydantic classes, TypedDicts and JSON schemas."""
import enum
import inspect
import re
import types
import typing

_NAMES = {int: "integer", float: "number", str: "string", bool: "boolean", list: "array", dict: "object"}


def schema_of(hint):
    """The JSON schema of a type hint. Annotated[int, "text"] adds a description."""
    if hasattr(hint, "model_json_schema"):
        return hint.model_json_schema()
    origin, args = typing.get_origin(hint), typing.get_args(hint)
    if origin is typing.Annotated:
        told = next((x if isinstance(x, str) else getattr(x, "description", None) for x in args[1:]), None)
        return {**({"description": told} if told else {}), **schema_of(args[0])}
    if origin is typing.Literal:
        return {"enum": list(args), "type": _NAMES.get(type(args[0]), "string")}
    if origin in (typing.Union, types.UnionType):
        return {"anyOf": [{"type": "null"} if a is type(None) else schema_of(a) for a in args]}
    if origin in (list, tuple, set):
        return {"items": schema_of(args[0]) if args else {}, "type": "array"}
    if origin is dict:
        return {"additionalProperties": schema_of(args[1]), "type": "object"} if args else {"type": "object"}
    if isinstance(hint, type) and issubclass(hint, enum.Enum):
        return {"enum": [x.value for x in hint], "type": "string"}
    if typing.is_typeddict(hint):
        return convert_to_json_schema(hint)[2]
    return {} if hint is typing.Any else {"items": {}, "type": "array"} if hint is list else {"type": _NAMES.get(hint, "string")}


def google_docstring(text):
    """The description of a function and of its arguments from a docstring with a section "Args:"."""
    head, _, rest = text.partition("Args:")
    told, last = {}, None
    for line in rest.splitlines():
        m = re.match(r"\s*(\w+)(?:\s*\([^)]*\))?:\s*(.*)", line)
        if m and m.group(1) in ("Returns", "Raises", "Yields", "Example", "Examples"):
            break
        if m:
            last = m.group(1)
            told[last] = m.group(2).strip()
        elif last and line.strip():
            told[last] += " " + line.strip()
    return head.strip(), told


def without_titles(schema):
    """pydantic writes a title for every field. A tool does not need it."""
    if isinstance(schema, list):
        return [without_titles(x) for x in schema]
    if not isinstance(schema, dict):
        return schema
    return {k: {name: without_titles(p) for name, p in v.items()} if k == "properties" else without_titles(v)
            for k, v in schema.items() if k != "title" or not isinstance(v, str)}


def convert_to_json_schema(schema, strict=None):
    """(name, description, JSON schema) of a pydantic class, a TypedDict or a JSON schema with a title."""
    if isinstance(schema, dict):
        if "function" in schema:  # a tool in the format of OpenAI
            f = schema["function"]
            return f["name"], f.get("description", ""), f.get("parameters", {})
        body = schema.get("parameters") or schema.get("schema") or schema
        return schema.get("title") or schema.get("name") or "output", schema.get("description", ""), body
    if hasattr(schema, "model_json_schema"):
        body = schema.model_json_schema()
    else:
        hints = typing.get_type_hints(schema, include_extras=True)
        told = google_docstring(inspect.getdoc(schema) or "")[1]
        fields = {k: {**schema_of(v), **({"description": told[k]} if k in told else {})} for k, v in hints.items()}
        body = {"properties": fields, "required": [k for k in hints if k in getattr(schema, "__required_keys__", hints)], "type": "object"}
    if strict:
        body = {**body, "required": list(body.get("properties", {})), "additionalProperties": False}
    return schema.__name__, inspect.getdoc(schema) or "", body


def convert_to_openai_tool(tool, *, strict=None):
    """A tool in the format of OpenAI: {"type": "function", "function": {name, description, parameters}}."""
    if hasattr(tool, "to_openai"):
        out = tool.to_openai()
    elif isinstance(tool, dict) and ("function" in tool or tool.get("type", "function") not in ("function", "object")):
        out = tool
    elif isinstance(tool, (dict, type)):
        name, description, parameters = convert_to_json_schema(tool)
        parameters = {k: v for k, v in without_titles(parameters).items() if k != "description"}
        out = {"type": "function", "function": {"name": name, "description": description, "parameters": parameters}}
    else:
        from ..tools import StructuredTool
        out = StructuredTool.from_function(tool).to_openai()
    if strict is not None and "function" in out:
        body = dict(out["function"]["parameters"], **({"additionalProperties": False} if strict else {}))
        out = {**out, "function": {**out["function"], "strict": strict, "parameters": body}}
    return out


def convert_to_openai_function(tool, *, strict=None):
    return convert_to_openai_tool(tool, strict=strict)["function"]


def openai_tool_choice(choice, tools):
    """The tool_choice of a request: auto, none, any (at least one call), or the name of the tool that must be called."""
    if choice in (None, False, "auto"):
        return None
    if choice in ("any", "required", True):
        return "required"
    if choice == "none" or isinstance(choice, dict):
        return choice
    if choice not in [t["function"]["name"] for t in tools]:
        raise ValueError(f"Tool choice {choice} was specified, but the only provided tools were {[t['function']['name'] for t in tools]}.")
    return {"type": "function", "function": {"name": choice}}
