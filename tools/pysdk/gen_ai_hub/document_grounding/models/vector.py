"""The Vector API: collections with documents and chunks that a program puts there itself."""
from __future__ import annotations

from _mybtp.model import Field, Model
from .pipeline import Answer


class VectorKeyValueListPair(Model):
    key: str
    value: list[str]


class VectorSearchDocumentKeyValueListPair(VectorKeyValueListPair):
    """selectMode ["ignoreIfKeyAbsent"] also takes documents without this key."""
    selectMode: list[str] | None = None


class EmbeddingConfig(Model):
    modelName: str = "text-embedding-3-large"


class CollectionCreateRequest(Model):
    title: str | None = None
    embeddingConfig: EmbeddingConfig
    metadata: list[VectorKeyValueListPair] | None = Field(factory=list)


class Collection(Answer):
    id: str
    title: str | None = None
    embeddingConfig: EmbeddingConfig | None = None
    metadata: list[VectorKeyValueListPair] | None = None


class CollectionsListResponse(Answer):
    count: int | None = None
    resources: list[Collection]


class CollectionPendingResponse(Answer):
    """The service is still at work. Location: where to ask for the state."""
    Location: str | None = None
    status: str = "PENDING"


class CollectionCreatedResponse(Answer):
    collectionURL: str
    status: str = "CREATED"


class CollectionDeletedResponse(Answer):
    collectionURL: str
    status: str = "DELETED"


class TextOnlyBaseChunk(Model):
    content: str
    metadata: list[VectorKeyValueListPair] | None = Field(factory=list)


class VectorDocumentKeyValueListPair(VectorKeyValueListPair):
    """matchMode ALL: a search has to name all of these values, ANY: one of them is enough."""
    matchMode: str | None = None


class BaseDocument(Model):
    chunks: list[TextOnlyBaseChunk]
    metadata: list[VectorDocumentKeyValueListPair] | None = Field(factory=list)

    def prepare(self, data):
        return {**data, "metadata": [m.model_dump() if isinstance(m, Model) else m for m in data.get("metadata") or []]}


class VectorDocument(BaseDocument):
    """A document of a collection with its ID, for an update."""
    id: str


class DocumentsCreateRequest(Model):
    documents: list[BaseDocument]


class DocumentsUpdateRequest(Model):
    documents: list[VectorDocument]


class DocumentWithoutChunks(Answer):
    id: str
    metadata: list[VectorDocumentKeyValueListPair] | None = None


class DocumentsListResponse(Answer):
    documents: list[DocumentWithoutChunks]


class DocumentsResponse(Answer):
    count: int | None = None
    resources: list[DocumentWithoutChunks]


class VectorChunk(Answer):
    id: str
    content: str
    metadata: list[VectorKeyValueListPair] | None = None


class DocumentOutput(Answer):
    id: str
    metadata: list[VectorDocumentKeyValueListPair] | None = None
    chunks: list[VectorChunk]


class DocumentsChunk(Answer):
    """A collection with the documents and chunks that a search found in it."""
    id: str
    title: str | None = None
    metadata: list[VectorKeyValueListPair] | None = None
    documents: list[DocumentOutput]


class VectorSearchConfiguration(Model):
    """The most chunks or the most documents of the answer, not both."""
    maxChunkCount: int | None = None
    maxDocumentCount: int | None = None

    def check(self):
        if self.maxChunkCount is not None and self.maxDocumentCount is not None:
            raise ValueError("Cannot specify both maxChunkCount and maxDocumentCount.")


class VectorSearchFilter(Model):
    id: str
    collectionIds: list[str]
    configuration: VectorSearchConfiguration
    collectionMetadata: list[VectorKeyValueListPair] | None = Field(factory=list)
    documentMetadata: list[VectorSearchDocumentKeyValueListPair] | None = Field(factory=list)
    chunkMetadata: list[VectorKeyValueListPair] | None = Field(factory=list)


class TextSearchRequest(Model):
    query: str
    filters: list[VectorSearchFilter]


class VectorPerFilterSearchResult(Answer):
    filterId: str
    results: list[DocumentsChunk]


class VectorSearchResults(Answer):
    results: list[VectorPerFilterSearchResult]
