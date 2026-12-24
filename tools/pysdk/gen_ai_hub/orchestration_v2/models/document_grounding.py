"""The grounding module: finds passages in your documents and puts them into a placeholder of the template."""
from enum import Enum

from .base import ABCBaseModel


class GroundingType(str, Enum):
    DOCUMENT_GROUNDING_SERVICE = "document_grounding_service"


class DataRepositoryType(str, Enum):
    VECTOR = "vector"
    URL = "help.sap.com"


class GroundingSearchConfig(ABCBaseModel):
    """How many passages (chunks) or documents a search brings back."""
    max_chunk_count: int | None = None
    max_document_count: int | None = None

    def check(self):
        if self.max_chunk_count is not None and self.max_document_count is not None:
            raise ValueError("set max_chunk_count or max_document_count, not both")


class KeyValueListPair(ABCBaseModel):
    key: str
    value: list[str] | str


class DocumentMetadataKeyValueListPairs(KeyValueListPair):
    """select_mode ["ignoreIfKeyAbsent"] also takes documents that do not have the key."""
    select_mode: list[str] | None = None


class DocumentGroundingFilter(ABCBaseModel):
    id: str | None = None
    data_repository_type: DataRepositoryType
    search_config: GroundingSearchConfig | None = None
    data_repositories: list[str] | None = None
    data_repository_metadata: list[KeyValueListPair] | None = None
    document_metadata: list[DocumentMetadataKeyValueListPairs] | None = None
    chunk_metadata: list[KeyValueListPair] | None = None


class DocumentGroundingPlaceholders(ABCBaseModel):
    """input: the placeholders that make up the question. output: the placeholder that gets the passages."""
    input: list[str]
    output: str


class DocumentGroundingConfig(ABCBaseModel):
    filters: list[DocumentGroundingFilter] | None = None
    placeholders: DocumentGroundingPlaceholders
    metadata_params: list[str] | None = None


class GroundingModuleConfig(ABCBaseModel):
    type: GroundingType = GroundingType.DOCUMENT_GROUNDING_SERVICE
    config: DocumentGroundingConfig
