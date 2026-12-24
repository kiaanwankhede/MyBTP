"""The Retrieval API: one search over the data repositories of pipelines, vector collections and help.sap.com."""
from __future__ import annotations

from enum import Enum

from _mybtp.model import Field, Model
from .pipeline import Answer


class DataRepositoryType(str, Enum):
    VECTOR = "vector"
    HELP_SAP_COM = "help.sap.com"


class RetrievalKeyValueListPair(Model):
    key: str
    value: list[str]


class RetrievalDocumentKeyValueListPair(RetrievalKeyValueListPair):
    matchMode: str | None = None


class RetrievalSearchDocumentKeyValueListPair(RetrievalKeyValueListPair):
    """selectMode ["ignoreIfKeyAbsent"] also takes documents without this key."""
    selectMode: list[str] | None = None


class RetrievalSearchConfiguration(Model):
    """The most chunks or the most documents of the answer, not both."""
    maxChunkCount: int | None = None
    maxDocumentCount: int | None = None

    def check(self):
        if self.maxChunkCount is not None and self.maxDocumentCount is not None:
            raise ValueError("Cannot specify both maxChunkCount and maxDocumentCount.")


class RetrievalSearchFilter(Model):
    id: str
    searchConfiguration: RetrievalSearchConfiguration | None = None
    dataRepositories: list[str] = Field(factory=lambda: ["*"])
    dataRepositoryType: str
    dataRepositoryMetadata: list[RetrievalKeyValueListPair] | None = Field(factory=list)
    documentMetadata: list[RetrievalSearchDocumentKeyValueListPair] | None = Field(factory=list)
    chunkMetadata: list[RetrievalKeyValueListPair] | None = Field(factory=list)

    def prepare(self, data):
        kind = data.get("dataRepositoryType")
        return {**data, "dataRepositoryType": kind.value} if isinstance(kind, Enum) else data


class RetrievalSearchInput(Model):
    query: str
    filters: list[RetrievalSearchFilter]


class DataRepository(Answer):
    id: str
    title: str | None = None
    type: str | None = None
    metadata: list[RetrievalKeyValueListPair] | None = None


class DataRepositories(Answer):
    count: int | None = None
    resources: list[DataRepository]


class RetrievalChunk(Answer):
    id: str
    content: str
    metadata: list[RetrievalKeyValueListPair] | None = None


class RetrievalDocument(Answer):
    id: str
    metadata: list[RetrievalDocumentKeyValueListPair] | None = None
    chunks: list[RetrievalChunk]


class DataRepositoryWithDocuments(Answer):
    id: str
    title: str | None = None
    metadata: list[RetrievalKeyValueListPair] | None = None
    documents: list[RetrievalDocument]


class RetrievalDataRepositorySearchResult(Answer):
    dataRepository: DataRepositoryWithDocuments


class RetrievalPerFilterSearchResult(Answer):
    filterId: str
    results: list[RetrievalDataRepositorySearchResult]


class RetrievalPerFilterSearchResultError(Answer):
    message: str


class RetrievalPerFilterSearchResultWithError(Answer):
    filterId: str
    error: RetrievalPerFilterSearchResultError


class RetrievalSearchResults(Answer):
    results: list[RetrievalPerFilterSearchResult | RetrievalPerFilterSearchResultWithError]
