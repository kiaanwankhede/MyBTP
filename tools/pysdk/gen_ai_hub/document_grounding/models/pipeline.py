"""Pipelines: they read the documents of a store, cut them into chunks and keep the embeddings in a data repository."""
from __future__ import annotations

from enum import Enum
from typing import Literal

from _mybtp.model import Model


class Answer(Model):
    """What the service answers: new fields are kept."""
    extra = "allow"


class DataRepositoryMetadataItem(Model):
    key: str
    value: list[str]


class MetaData(Model):
    """destination: the generic secret of a server that knows the metadata of the documents. dataRepositoryMetadata: your own keys and values."""
    destination: str | None = None
    dataRepositoryMetadata: list[DataRepositoryMetadataItem] | None = None


class CommonConfiguration(Model):
    """destination: the name of the generic secret for the document store. The other fields limit the documents or plan the runs."""
    destination: str
    cronExpression: str | None = None
    s3: dict | None = None
    sftp: dict | None = None


class SharePointSite(Model):
    name: str
    includePaths: list[str] | None = None


class SharePointConfig(Model):
    site: SharePointSite


class MSSharePointConfiguration(Model):
    destination: str
    sharePoint: SharePointConfig
    cronExpression: str | None = None


class S3PipelineCreateRequest(Model):
    type: Literal["S3"] = "S3"
    configuration: CommonConfiguration
    metadata: MetaData | None = None


class SFTPPipelineCreateRequest(Model):
    type: Literal["SFTP"] = "SFTP"
    configuration: CommonConfiguration
    metadata: MetaData | None = None


class MSSharePointPipelineCreateRequest(Model):
    type: Literal["MSSharePoint"] = "MSSharePoint"
    configuration: MSSharePointConfiguration
    metadata: MetaData | None = None


class PipelineIdResponse(Answer):
    pipelineId: str


class BasePipelineResponse(Answer):
    id: str
    type: str
    metadata: MetaData | None = None


class S3PipelineGetResponse(BasePipelineResponse):
    configuration: CommonConfiguration


class SFTPPipelineGetResponse(BasePipelineResponse):
    configuration: CommonConfiguration


class MSSharePointConfigurationGetResponse(Answer):
    destination: str
    sharePoint: SharePointConfig | None = None


class MSSharePointPipelineGetResponse(BasePipelineResponse):
    configuration: MSSharePointConfigurationGetResponse


KINDS = {"S3": S3PipelineGetResponse, "SFTP": SFTPPipelineGetResponse, "MSSharePoint": MSSharePointPipelineGetResponse}


def pipeline_of(data):
    """The class for the type of a pipeline, SAP Build Work Zone and SAP Document Management Service without one of their own."""
    return KINDS.get(data.get("type"), BasePipelineResponse)(**data)


class GetPipelinesResponse(Answer):
    count: int | None = None
    resources: list[BasePipelineResponse]

    def prepare(self, data):
        return {**data, "resources": [pipeline_of(p) if isinstance(p, dict) else p for p in data.get("resources") or []]}


class PipelineExecutionStatus(str, Enum):
    NEW = "NEW"
    UNKNOWN = "UNKNOWN"
    INPROGRESS = "INPROGRESS"
    FINISHED = "FINISHED"
    FINISHED_WITH_ERRORS = "FINISHEDWITHERRORS"
    TIMEOUT = "TIMEOUT"


class GetPipelineStatusResponse(Answer):
    lastStarted: str | None = None
    status: PipelineExecutionStatus | None = None


class PipelineExecution(Answer):
    id: str
    status: PipelineExecutionStatus | None = None
    createdAt: str | None = None
    modifiedAt: str | None = None


class GetPipelineExecutionsResponse(Answer):
    count: int | None = None
    resources: list[PipelineExecution]


class DocumentStatus(str, Enum):
    TO_BE_PROCESSED = "TO_BE_PROCESSED"
    INDEXED = "INDEXED"
    REINDEXED = "REINDEXED"
    DEINDEXED = "DEINDEXED"
    FAILED = "FAILED"
    FAILED_TO_BE_RETRIED = "FAILED_TO_BE_RETRIED"
    TO_BE_SCHEDULED = "TO_BE_SCHEDULED"


class Document(Answer):
    id: str
    status: DocumentStatus | None = None
    title: str | None = None
    absoluteUrl: str | None = None
    viewLocation: str | None = None
    downloadLocation: str | None = None
    metadataId: str | None = None
    createdTimestamp: str | None = None
    lastUpdatedTimestamp: str | None = None


class DocumentsStatusResponse(Answer):
    count: int | None = None
    resources: list[Document]


class SearchPipelineRequest(Model):
    """All of the given keys must fit, one of the values of a key is enough."""
    dataRepositoryMetadata: list[DataRepositoryMetadataItem]


class SearchPipelineData(Answer):
    pipelineId: str


class SearchPipelinesResponse(Answer):
    count: int | None = None
    resources: list[SearchPipelineData]


class ManualPipelineTrigger(Model):
    """metadataOnly=True reads only the metadata again, not the documents."""
    pipelineId: str
    metadataOnly: bool | None = None
