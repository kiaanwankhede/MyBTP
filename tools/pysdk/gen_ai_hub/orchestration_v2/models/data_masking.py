from gen_ai_hub.orchestration.models.sap_data_privacy_integration import MaskingMethod, ProfileEntity  # noqa: F401
from .base import JSONSerializable, ser


class DPIStandardEntity(JSONSerializable):
    def __init__(self, type, replacement_strategy=None):
        self.type, self.replacement_strategy = type, replacement_strategy

    def to_dict(self):
        d = {"type": ser(self.type)}
        if self.replacement_strategy:
            d["replacement_strategy"] = ser(self.replacement_strategy)
        return d


class DPICustomEntity(JSONSerializable):
    def __init__(self, regex, replacement_strategy=None):
        self.regex, self.replacement_strategy = regex, replacement_strategy

    def to_dict(self):
        return {"regex": self.regex, "replacement_strategy": ser(self.replacement_strategy)}


class MaskingProviderConfig(JSONSerializable):
    def __init__(self, method, entities, allowlist=None, mask_grounding_input=None, type="sap_data_privacy_integration"):
        self.method, self.entities, self.allowlist, self.type = method, entities, allowlist or [], type

    def to_dict(self):
        return {"type": self.type, "method": ser(self.method), "entities": [ser(e) if not hasattr(e, "value") else {"type": e.value} for e in self.entities], "allowlist": self.allowlist}


class MaskingModuleConfig(JSONSerializable):
    def __init__(self, masking_providers=None, providers=None):
        self.masking_providers = masking_providers or providers or []

    def to_dict(self):
        return {"masking_providers": [ser(p) for p in self.masking_providers]}
