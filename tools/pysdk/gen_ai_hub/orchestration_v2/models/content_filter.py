from enum import Enum

from .base import JSONSerializable


class ContentFilterProvider(Enum):
    AZURE = "azure_content_safety"
    LLAMA_GUARD_3_8B = "llama_guard_3_8b"


class ContentFilter(JSONSerializable):
    def __init__(self, type, config):
        self.type, self.config = type, config

    def to_dict(self):
        t = self.type.value if hasattr(self.type, "value") else self.type
        return {"type": t, "config": self.config.config() if hasattr(self.config, "config") else self.config}
