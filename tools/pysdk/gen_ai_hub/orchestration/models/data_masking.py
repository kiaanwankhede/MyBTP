from .base import JSONSerializable, ser


class DataMasking(JSONSerializable):
    def __init__(self, providers):
        self.providers = providers

    def to_dict(self):
        return {"masking_providers": [ser(p) for p in self.providers]}
