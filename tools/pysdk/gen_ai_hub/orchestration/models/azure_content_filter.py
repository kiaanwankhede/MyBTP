from enum import Enum

from .base import JSONSerializable


class AzureThreshold(int, Enum):
    ALLOW_SAFE = 0
    ALLOW_SAFE_LOW = 2
    ALLOW_SAFE_LOW_MEDIUM = 4
    ALLOW_ALL = 6


class AzureContentFilter(JSONSerializable):
    def __init__(self, hate=AzureThreshold.ALLOW_SAFE, sexual=AzureThreshold.ALLOW_SAFE, self_harm=AzureThreshold.ALLOW_SAFE,
                 violence=AzureThreshold.ALLOW_SAFE, prompt_shield=False, protected_material_code=False):
        self.hate, self.sexual, self.self_harm, self.violence = hate, sexual, self_harm, violence
        self.prompt_shield, self.protected_material_code = prompt_shield, protected_material_code

    def config(self):
        v = lambda x: x.value if hasattr(x, "value") else x  # noqa: E731
        d = {"hate": v(self.hate), "sexual": v(self.sexual), "self_harm": v(self.self_harm), "violence": v(self.violence)}
        if self.prompt_shield:
            d["prompt_shield"] = True
        if self.protected_material_code:
            d["protected_material_code"] = True
        return d

    def to_dict(self):
        return {"type": "azure_content_safety", "config": self.config()}
