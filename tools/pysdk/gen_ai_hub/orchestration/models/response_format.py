"""Response formats of the templating module: text, json_object and json_schema (structured output)."""
from .base import JSONSerializable


class ResponseFormatText(JSONSerializable):
    def to_dict(self):
        return {"type": "text"}


class ResponseFormatJsonObject(JSONSerializable):
    def to_dict(self):
        return {"type": "json_object"}


class ResponseFormatJsonSchema(JSONSerializable):
    def __init__(self, name, schema, description=None, strict=None):
        if not name:
            raise ValueError("ResponseFormatJsonSchema needs a name")
        if not isinstance(schema, dict):
            raise TypeError("schema must be a dict with a JSON Schema")
        self.name, self.schema, self.description, self.strict = name, schema, description, strict

    def to_dict(self):
        js = {"name": self.name, "schema": self.schema}
        if self.description:
            js["description"] = self.description
        if self.strict is not None:
            js["strict"] = self.strict
        return {"type": "json_schema", "json_schema": js}
