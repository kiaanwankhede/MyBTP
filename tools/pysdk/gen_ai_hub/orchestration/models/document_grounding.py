from enum import Enum

from .base import JSONSerializable, ser


class DataRepositoryType(str, Enum):
    VECTOR = "vector"
    HELP_SAP_COM = "help.sap.com"


class GroundingType(str, Enum):
    DOCUMENT_GROUNDING_SERVICE = "document_grounding_service"


class GroundingFilterSearch(JSONSerializable):
    def __init__(self, max_chunk_count=None, max_document_count=None):
        self.max_chunk_count, self.max_document_count = max_chunk_count, max_document_count

    def to_dict(self):
        return {k: v for k, v in {"max_chunk_count": self.max_chunk_count, "max_document_count": self.max_document_count}.items() if v is not None}


class DocumentGroundingFilter(JSONSerializable):
    def __init__(self, id, data_repository_type, search_config=None, data_repositories=None,
                 data_repository_metadata=None, document_metadata=None, chunk_metadata=None):
        self.id, self.data_repository_type, self.search_config = id, data_repository_type, search_config
        self.data_repositories = data_repositories
        self.data_repository_metadata, self.document_metadata, self.chunk_metadata = data_repository_metadata, document_metadata, chunk_metadata

    def to_dict(self):
        d = {"id": self.id, "data_repository_type": ser(self.data_repository_type)}
        if self.search_config:
            d["search_config"] = ser(self.search_config)
        if self.data_repositories:
            d["data_repositories"] = self.data_repositories
        for k in ("data_repository_metadata", "document_metadata", "chunk_metadata"):
            if getattr(self, k):
                d[k] = ser(getattr(self, k))
        return d


class DocumentGrounding(JSONSerializable):
    def __init__(self, input_params, output_param, filters=None, metadata_params=None):
        self.input_params, self.output_param, self.filters, self.metadata_params = input_params, output_param, filters or [], metadata_params

    def to_dict(self):
        d = {"filters": [ser(f) for f in self.filters], "input_params": self.input_params, "output_param": self.output_param}
        if self.metadata_params:
            d["metadata_params"] = self.metadata_params
        return d


class GroundingModule(JSONSerializable):
    def __init__(self, type, config):
        self.type, self.config = type, config

    def to_dict(self):
        return {"type": ser(self.type), "config": ser(self.config)}
