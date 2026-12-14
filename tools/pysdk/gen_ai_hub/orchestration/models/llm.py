from .base import JSONSerializable


class LLM(JSONSerializable):
    def __init__(self, name, version="latest", parameters=None):
        self.name, self.version, self.parameters = name, version, parameters or {}

    def to_dict(self):
        return {"model_name": self.name, "model_version": self.version, "model_params": self.parameters}
