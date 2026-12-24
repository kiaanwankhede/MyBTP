"""LLM Batch Service: thousands of requests for one model in a file, answered in the background.

    from gen_ai_hub.batch_service import BatchService
"""
from .exceptions import BatchServiceError
from .models import (BatchCancelResponse, BatchCreateRequest, BatchCreateResponse, BatchDeleteResponse, BatchDetailResponse, BatchInput,
                     BatchInputDetail, BatchListResponse, BatchOutput, BatchOutputDetail, BatchSpec, BatchStatus, BatchStatusDetail,
                     BatchStatusResponse, BatchSummary, ErrorResponse)
from .service import BatchService

__all__ = ["BatchService", "BatchServiceError", "BatchCancelResponse", "BatchCreateRequest", "BatchCreateResponse", "BatchDeleteResponse",
           "BatchDetailResponse", "BatchInput", "BatchInputDetail", "BatchListResponse", "BatchOutput", "BatchOutputDetail", "BatchSpec",
           "BatchStatus", "BatchStatusDetail", "BatchStatusResponse", "BatchSummary", "ErrorResponse"]
