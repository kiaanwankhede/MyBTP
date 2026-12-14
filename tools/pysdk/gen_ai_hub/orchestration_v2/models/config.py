from .base import JSONSerializable, ser


class ModuleConfig(JSONSerializable):
    def __init__(self, prompt_templating, grounding=None, masking=None, filtering=None, translation=None):
        self.prompt_templating, self.grounding, self.masking, self.filtering, self.translation = prompt_templating, grounding, masking, filtering, translation

    def to_dict(self):
        d = {"prompt_templating": ser(self.prompt_templating)}
        for k in ("grounding", "masking", "filtering", "translation"):
            if getattr(self, k):
                d[k] = ser(getattr(self, k))
        return d


class OrchestrationConfig(JSONSerializable):
    def __init__(self, modules, stream=None):
        self.modules, self.stream = modules, stream

    def to_dict(self):
        return {"modules": ser(self.modules)}
