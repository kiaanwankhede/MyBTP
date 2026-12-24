"""Tools and schemas in the format of OpenAI: from @tool functions, plain functions, pydantic classes, TypedDicts and JSON schemas."""
import inspect
import typing

_NAMES = {int: "integer", float: "number", str: "string", bool: "boolean", list: "array", dict: "object"}


def _of_hint(hint):
    if hasattr(hint, "model_json_schema"):
        return hint.model_json_schema()
    origin, args = typing.get_origin(hint), typing.get_args(hint)
    if origin is typing.Annotated:
        return _of_hint(args[0])
    if origin is typing.Literal:
        return {"type": "string", "enum": list(args)}
    if origin in (list, tuple, set):
        return {"type": "array", "items": _of_hint(args[0]) if args else {}}
    if origin is dict:
        return {"type": "object"}
    real = [a for a in args if a is not type(None)]
    if origin is not None and real and len(real) < len(args):  # Optional[...]
        return _of_hint(real[0])
    return {"type": _NAMES.get(hint, "string")}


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
        hints = typing.get_type_hints(schema)
        body = {"type": "object", "properties": {k: _of_hint(v) for k, v in hints.items()}, "required": list(hints)}
    if strict:
        body = {**body, "required": list(body.get("properties", {})), "additionalProperties": False}
    return schema.__name__, inspect.getdoc(schema) or "", body


def convert_to_openai_tool(tool):
    """A tool in the format of OpenAI: {"type": "function", "function": {name, description, parameters}}."""
    if hasattr(tool, "to_openai"):
        return tool.to_openai()
    if isinstance(tool, dict) and "function" in tool:
        return tool
    if isinstance(tool, dict) or isinstance(tool, type):
        name, description, parameters = convert_to_json_schema(tool)
        return {"type": "function", "function": {"name": name, "description": description, "parameters": parameters}}
    from ..tools import StructuredTool
    return StructuredTool(tool).to_openai()


def convert_to_openai_function(tool):
    return convert_to_openai_tool(tool)["function"]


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
