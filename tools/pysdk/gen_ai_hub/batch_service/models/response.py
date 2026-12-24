from __future__ import annotations

from enum import Enum

from .base import ResponseBaseModel


class BatchStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"
    CANCELLING = "CANCELLING"


class BatchCreateResponse(ResponseBaseModel):
    id: str
    status: str
    message: str | None = None
    created_at: str | None = None


class BatchInputDetail(ResponseBaseModel):
    uri: str


class BatchOutputDetail(ResponseBaseModel):
    uri: str


class BatchStatusDetail(ResponseBaseModel):
    """The state of a job now and the one it is going to. The service has more states than BatchStatus names, for example IN_PROGRESS."""
    current_status: str
    target_status: str | None = None
    message: str | None = None
    updated_at: str | None = None


class BatchStatusResponse(BatchStatusDetail):
    pass


class BatchDetailResponse(ResponseBaseModel):
    id: str
    type: str | None = None
    provider: str | None = None
    input: BatchInputDetail | None = None
    output: BatchOutputDetail | None = None
    spec: dict | None = None
    status: BatchStatusDetail | None = None
    created_at: str | None = None


class BatchSummary(ResponseBaseModel):
    id: str
    type: str | None = None
    provider: str | None = None
    status: str | None = None
    created_at: str | None = None


class BatchListResponse(ResponseBaseModel):
    count: int
    resources: list[BatchSummary] | None = None


class BatchCancelResponse(ResponseBaseModel):
    id: str
    message: str | None = None
    created_at: str | None = None


class BatchDeleteResponse(ResponseBaseModel):
    id: str
    message: str | None = None
    created_at: str | None = None


class ErrorResponse(ResponseBaseModel):
    message: str | None = None
    request_id: str | None = None
