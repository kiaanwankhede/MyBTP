"""openai (practice build): the clients, answers and errors of OpenAI's Python library, as far as programs for SAP AI Core use them."""
from ._client import AsyncAzureOpenAI, AsyncOpenAI, AzureOpenAI, OpenAI, Stream, pydantic_function_tool
from ._exceptions import (APIConnectionError, APIError, APIStatusError, APITimeoutError, AuthenticationError, BadRequestError, ConflictError,
                          ContentFilterFinishReasonError, InternalServerError, LengthFinishReasonError, NotFoundError, OpenAIError,
                          PermissionDeniedError, RateLimitError, UnprocessableEntityError)
from ._models import BaseModel

__version__ = "2.54.0"
__all__ = ["OpenAI", "AsyncOpenAI", "AzureOpenAI", "AsyncAzureOpenAI", "Stream", "BaseModel", "pydantic_function_tool", "OpenAIError", "APIError",
           "APIStatusError", "APITimeoutError", "APIConnectionError", "BadRequestError", "AuthenticationError", "PermissionDeniedError", "NotFoundError",
           "ConflictError", "UnprocessableEntityError", "RateLimitError", "InternalServerError", "LengthFinishReasonError", "ContentFilterFinishReasonError"]
