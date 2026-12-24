"""The answers of the orchestration service. message in a whole answer, delta in the pieces of a stream."""
from typing import Any

from .base import Field, ResponseModel
from .message import ChatMessage, ReasoningBlock, ResponseChatMessage


class TopLogprob(ResponseModel):
    token: str
    logprob: float
    bytes: list[int] | None = None


class ChatCompletionTokenLogprob(ResponseModel):
    token: str
    logprob: float
    bytes: list[int] | None = None
    top_logprobs: list[TopLogprob] | None = None


class ChoiceLogprobs(ResponseModel):
    content: list[ChatCompletionTokenLogprob] | None = None
    refusal: list[ChatCompletionTokenLogprob] | None = None


class CompletionTokensDetails(ResponseModel):
    accepted_prediction_tokens: int | None = None
    audio_tokens: int | None = None
    reasoning_tokens: int | None = None
    rejected_prediction_tokens: int | None = None


class PromptTokensDetails(ResponseModel):
    """cache_creation_tokens were written to the prompt cache, cached_tokens were read from it."""
    audio_tokens: int | None = None
    cached_tokens: int | None = None
    cache_creation_tokens: int | None = None


class TokenUsage(ResponseModel):
    completion_tokens: int = 0
    prompt_tokens: int = 0
    total_tokens: int = 0
    completion_tokens_details: CompletionTokensDetails | None = None
    prompt_tokens_details: PromptTokensDetails | None = None


class Citation(ResponseModel):
    ref_id: int | None = None
    title: str | None = None
    url: str | None = None
    start_index: int | None = None
    end_index: int | None = None


class LLMChoice(ResponseModel):
    """finish_reason is one word for all providers. provider_specific_fields has the provider's own word when that differs."""
    index: int = 0
    message: ResponseChatMessage
    logprobs: ChoiceLogprobs | None = None
    finish_reason: str | None = None
    provider_specific_fields: dict[str, Any] | None = None


class LLMModuleResult(ResponseModel):
    id: str | None = None
    object: str | None = None
    created: int | None = None
    model: str | None = None
    system_fingerprint: str | None = None
    choices: list[LLMChoice]
    usage: TokenUsage | None = None
    citations: list[Citation] | None = None


class GenericModuleResult(ResponseModel):
    message: str | None = None
    data: dict[str, Any] | None = None


class ModuleResults(ResponseModel):
    """What each module did: the grounding result, the filled template, the masked prompt, the scores of the filters, the model's own answer."""
    grounding: GenericModuleResult | None = None
    templating: list[ChatMessage] | None = None
    input_translation: GenericModuleResult | None = None
    input_masking: GenericModuleResult | None = None
    input_filtering: GenericModuleResult | None = None
    llm: LLMModuleResult | None = None
    output_filtering: GenericModuleResult | None = None
    output_translation: GenericModuleResult | None = None
    output_unmasking: list[LLMChoice] | None = None


class SAPAPIError(ResponseModel):
    request_id: str | None = None
    code: int | None = None
    message: str | None = None
    location: str | None = None
    intermediate_results: dict[str, Any] | None = None
    headers: dict[str, Any] | None = None


class ErrorResponse(ResponseModel):
    error: SAPAPIError | list[SAPAPIError]


class CompletionPostResponse(ResponseModel):
    request_id: str | None = None
    intermediate_results: ModuleResults | None = None
    final_result: LLMModuleResult
    intermediate_failures: list[SAPAPIError] | None = None


class OrchestrationResponseWithRetries(CompletionPostResponse):
    """The answer of run_with_retries(): retries says how often the SDK had to ask again."""
    retries: int = 0


class StreamFunctionObject(ResponseModel):
    name: str | None = None
    arguments: str | None = None


class StreamToolCall(ResponseModel):
    """One piece of a tool call. Pieces with the same index belong together."""
    index: int = 0
    id: str | None = None
    type_: str | None = Field(None, alias="type")
    function: StreamFunctionObject | None = None


class StreamDelta(ResponseModel):
    role: str | None = None
    content: str = ""
    tool_calls: list[StreamToolCall] | None = None
    reasoning_content: list[ReasoningBlock] | None = None


class StreamLLMChoice(ResponseModel):
    index: int = 0
    delta: StreamDelta
    logprobs: ChoiceLogprobs | None = None
    finish_reason: str | None = None
    provider_specific_fields: dict[str, Any] | None = None


class StreamLLMModuleResult(ResponseModel):
    id: str | None = None
    object: str | None = None
    created: int | None = None
    model: str | None = None
    system_fingerprint: str | None = None
    choices: list[StreamLLMChoice]
    usage: TokenUsage | None = None
    citations: list[Citation] | None = None


class StreamModuleResults(ModuleResults):
    llm: StreamLLMModuleResult | None = None
    output_unmasking: list[StreamLLMChoice] | None = None


class SAPAPIErrorStreaming(SAPAPIError):
    pass


class ErrorResponseStreaming(ResponseModel):
    error: SAPAPIErrorStreaming | list[SAPAPIErrorStreaming]


class StreamCompletionPostResponse(ResponseModel):
    request_id: str | None = None
    intermediate_results: StreamModuleResults | None = None
    final_result: StreamLLMModuleResult
    intermediate_failures: list[SAPAPIError] | None = None
