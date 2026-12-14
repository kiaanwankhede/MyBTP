from .base import JSONSerializable


class LLMModelDetails(JSONSerializable):
    def __init__(self, name, version="latest", params=None, parameters=None, timeout=None, max_retries=None):
        self.name, self.version = name, version
        self.params = params if params is not None else (parameters or {})

    def to_dict(self):
        return {"name": self.name, "version": self.version, "params": self.params}
