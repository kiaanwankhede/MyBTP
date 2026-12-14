from .base import JSONSerializable, ser


class TranslationConfig(JSONSerializable):
    def __init__(self, target_language, source_language=None, apply_to=None):
        self.target_language, self.source_language = target_language, source_language

    def to_dict(self):
        d = {"target_language": self.target_language}
        if self.source_language:
            d["source_language"] = self.source_language
        return d


class SAPDocumentTranslation(JSONSerializable):
    def __init__(self, config, type="sap_document_translation"):
        self.config, self.type = config, type

    def to_dict(self):
        return {"type": self.type, "config": ser(self.config)}


class TranslationModuleConfig(JSONSerializable):
    def __init__(self, input=None, output=None):
        self.input, self.output = input, output

    def to_dict(self):
        d = {}
        if self.input:
            d["input"] = ser(self.input)
        if self.output:
            d["output"] = ser(self.output)
        return d
