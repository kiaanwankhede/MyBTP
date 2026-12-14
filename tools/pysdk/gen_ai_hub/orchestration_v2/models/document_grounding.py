from gen_ai_hub.orchestration.models.document_grounding import DataRepositoryType, GroundingType  # noqa: F401
from .base import JSONSerializable, ser


class GroundingSearchConfig(JSONSerializable):
    def __init__(self, max_chunk_count=None, max_document_count=None):
        self.max_chunk_count, self.max_document_count = max_chunk_count, max_document_count

    def to_dict(self):
        return {k: v for k, v in {"max_chunk_count": self.max_chunk_count, "max_document_count": self.max_document_count}.items() if v is not None}


class DocumentGroundingFilter(JSONSerializable):
    def __init__(self, id=None, data_repository_type="vector", search_config=None, data_repositories=None,
                 data_repository_metadata=None, document_metadata=None, chunk_metadata=None):
        self.id, self.data_repository_type, self.search_config, self.data_repositories = id, data_repository_type, search_config, data_repositories

    def to_dict(self):
        d = {"data_repository_type": ser(self.data_repository_type)}
        if self.id:
            d["id"] = self.id
        if self.search_config:
            d["search_config"] = ser(self.search_config)
        if self.data_repositories:
            d["data_repositories"] = self.data_repositories
        return d


class DocumentGroundingPlaceholders(JSONSerializable):
    def __init__(self, input, output):
        self.input, self.output = input, output

    def to_dict(self):
        return {"input": self.input, "output": self.output}


class DocumentGroundingConfig(JSONSerializable):
    def __init__(self, placeholders, filters=None, metadata_params=None):
        self.placeholders, self.filters, self.metadata_params = placeholders, filters or [], metadata_params

    def to_dict(self):
        d = {"placeholders": ser(self.placeholders), "filters": [ser(f) for f in self.filters]}
        if self.metadata_params:
            d["metadata_params"] = self.metadata_params
        return d


class GroundingModuleConfig(JSONSerializable):
    def __init__(self, type, config):
        self.type, self.config = type, config

    def to_dict(self):
        return {"type": ser(self.type), "config": ser(self.config)}
