"""Base of the classes for orchestration v2. model_dump() gives the JSON that the service wants: names as in the API, no empty fields."""
from _mybtp.model import Field, Model, plain  # noqa: F401


class ABCBaseModel(Model):
    """Keyword arguments only. A name that the class does not know, a missing value or a wrong type raises a ValidationError."""


class ResponseModel(Model):
    """Part of an answer: every field may be missing, and new fields of the service are kept."""
    extra = "allow"


def ser(v):
    """The value for the request: objects of this SDK, enums, lists and dictionaries."""
    return v.to_dict() if hasattr(v, "to_dict") else plain(v)
