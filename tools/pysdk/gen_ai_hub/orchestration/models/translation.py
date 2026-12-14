from .base import JSONSerializable


class SAPDocumentTranslation(JSONSerializable):
    def __init__(self, source_language=None, target_language="en-US"):
        self.source_language, self.target_language = source_language, target_language

    def to_dict(self):
        c = {"target_language": self.target_language}
        if self.source_language:
            c["source_language"] = self.source_language
        return {"type": "sap_document_translation", "config": c}


InputTranslationConfig = SAPDocumentTranslation
OutputTranslationConfig = SAPDocumentTranslation
