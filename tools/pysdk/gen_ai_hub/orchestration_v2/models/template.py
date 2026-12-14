from .base import JSONSerializable, ser
from .message import SystemMessage, UserMessage, AssistantMessage  # noqa: F401


class Template(JSONSerializable):
    def __init__(self, template=None, defaults=None, response_format=None, tools=None, messages=None):
        self.template = template if template is not None else (messages or [])
        self.defaults = defaults or {}
        self.response_format, self.tools = response_format, tools

    def to_dict(self):
        d = {"template": [ser(m) for m in self.template], "defaults": dict(self.defaults)}
        if self.response_format is not None:
            d["response_format"] = ser(self.response_format)
        if self.tools:
            d["tools"] = ser(self.tools)
        return d


class PromptTemplatingModuleConfig(JSONSerializable):
    def __init__(self, prompt, model):
        self.prompt, self.model = prompt, model

    def to_dict(self):
        return {"prompt": ser(self.prompt), "model": ser(self.model)}
