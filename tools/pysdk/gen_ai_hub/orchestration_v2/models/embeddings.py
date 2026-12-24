"""Embeddings with the orchestration service: texts to vectors, with masking when it is wanted."""
from enum import Enum

from .base import ABCBaseModel, Field, ResponseModel
from .data_masking import MaskingModuleConfig


class EmbeddingsInputType(str, Enum):
    """What the text is for. Some models make other vectors for a question than for a document."""
    TEXT = "text"
    DOCUMENT = "document"
    QUERY = "query"
    SEARCH_DOCUMENT = "search_document"
    SEARCH_QUERY = "search_query"
    CLASSIFICATION = "classification"
    CLUSTERING = "clustering"
    IMAGE = "image"


class EmbeddingsEncodingFormat(str, Enum):
    FLOAT = "float"
    BASE64 = "base64"
    BINARY = "binary"


class EmbeddingsModelParams(ABCBaseModel):
    """dimensions: a shorter vector (fewer numbers), where the model can do that."""
    dimensions: int | None = None
    encoding_format: EmbeddingsEncodingFormat | None = None
    normalize: bool | None = None


class EmbeddingsModelDetails(ABCBaseModel):
    name: str
    version: str = "latest"
    params: EmbeddingsModelParams | None = None
    timeout: int | None = None
    max_retries: int | None = None


class EmbeddingsModelConfig(ABCBaseModel):
    model: EmbeddingsModelDetails


class EmbeddingsModuleConfigs(ABCBaseModel):
    embeddings: EmbeddingsModelConfig
    masking: MaskingModuleConfig | None = None


class EmbeddingsOrchestrationConfig(ABCBaseModel):
    modules: EmbeddingsModuleConfigs


class EmbeddingsInput(ABCBaseModel):
    """One text or a list of texts."""
    text: str | list[str]
    type_: EmbeddingsInputType | None = Field(None, alias="type")


class EmbeddingsRequest(ABCBaseModel):
    config: EmbeddingsOrchestrationConfig
    input: EmbeddingsInput


class EmbeddingResult(ResponseModel):
    object: str = "embedding"
    embedding: list[float] | str
    index: int = 0


class EmbeddingsUsage(ResponseModel):
    prompt_tokens: int = 0
    total_tokens: int = 0


class EmbeddingsResponse(ResponseModel):
    object: str = "list"
    data: list[EmbeddingResult]
    model: str | None = None
    usage: EmbeddingsUsage | None = None


class EmbeddingsPostResponse(ResponseModel):
    request_id: str | None = None
    intermediate_results: dict | None = None
    final_result: EmbeddingsResponse
