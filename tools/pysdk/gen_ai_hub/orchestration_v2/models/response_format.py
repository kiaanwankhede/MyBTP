"""The form of the answer: plain text, any JSON, or JSON by a schema."""
import re
from enum import Enum
from typing import Any, Literal

from .base import ABCBaseModel, Field


class ResponseFormatType(str, Enum):
    TEXT = "text"
    JSON_OBJECT = "json_object"
    JSON_SCHEMA = "json_schema"


class JSONResponseSchema(ABCBaseModel):
    """strict=True: the model may only answer exactly by the schema (every field required, no additional ones)."""
    name: str
    description: str | None = None
    schema_: dict[str, Any] | None = Field(None, alias="schema")
    strict: bool | None = None

    def check(self):
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", self.name):
            raise ValueError("name may have letters, digits, underscores and dashes, at most 64")


class ResponseFormatText(ABCBaseModel):
    type_: Literal["text"] = Field("text", alias="type")


class ResponseFormatJsonObject(ABCBaseModel):
    """The prompt must contain the word JSON."""
    type_: Literal["json_object"] = Field("json_object", alias="type")


class ResponseFormatJsonSchema(ABCBaseModel):
    type_: Literal["json_schema"] = Field("json_schema", alias="type")
    json_schema: JSONResponseSchema
