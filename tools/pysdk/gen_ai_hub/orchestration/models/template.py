from .base import JSONSerializable, ser
from .message import SystemMessage, UserMessage, AssistantMessage, Message  # noqa: F401


class TemplateValue(JSONSerializable):
    def __init__(self, name, value):
        self.name, self.value = name, value

    def to_dict(self):
        return {"name": self.name, "value": self.value}


class Template(JSONSerializable):
    def __init__(self, messages, defaults=None, response_format=None, tools=None):
        self.messages = messages
        self.defaults = defaults or []
        self.response_format, self.tools = response_format, tools

    def to_dict(self):
        d = {"template": [ser(m) for m in self.messages], "defaults": {v.name: v.value for v in self.defaults}}
        if self.response_format is not None:
            d["response_format"] = ser(self.response_format)
        if self.tools:
            d["tools"] = ser(self.tools)
        return d
