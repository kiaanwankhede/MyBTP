"""One entry in the list of filters: which filter it is, and its settings."""
from enum import Enum
from typing import Literal

from .azure_content_filter import AzureContentFilter, AzureContentSafetyInput, AzureContentSafetyOutput
from .base import ABCBaseModel, Field
from .granite_guardian_4_1_filter import GraniteGuardian41Filter
from .llama_guard_3_filter import LlamaGuard38bFilter


class ContentFilterProvider(str, Enum):
    AZURE = "azure_content_safety"
    LLAMA_GUARD_3_8B = "llama_guard_3_8b"
    GRANITE_GUARDIAN_4_1 = "granite_guardian_4_1"


class ContentFilter(ABCBaseModel):
    """The general form. The classes below set the type themselves."""
    type_: ContentFilterProvider = Field(alias="type")
    config: AzureContentFilter | LlamaGuard38bFilter | GraniteGuardian41Filter | None = None


class AzureContentSafetyInputFilterConfig(ABCBaseModel):
    type_: Literal[ContentFilterProvider.AZURE] = Field(ContentFilterProvider.AZURE, alias="type")
    config: AzureContentSafetyInput | None = None


class AzureContentSafetyOutputFilterConfig(ABCBaseModel):
    type_: Literal[ContentFilterProvider.AZURE] = Field(ContentFilterProvider.AZURE, alias="type")
    config: AzureContentSafetyOutput | None = None


class LlamaGuard38bFilterConfig(ABCBaseModel):
    type_: Literal[ContentFilterProvider.LLAMA_GUARD_3_8B] = Field(ContentFilterProvider.LLAMA_GUARD_3_8B, alias="type")
    config: LlamaGuard38bFilter


class GraniteGuardian41FilterConfig(ABCBaseModel):
    type_: Literal[ContentFilterProvider.GRANITE_GUARDIAN_4_1] = Field(ContentFilterProvider.GRANITE_GUARDIAN_4_1, alias="type")
    config: GraniteGuardian41Filter


class FilteringStreamOptions(ABCBaseModel):
    """overlap: how many characters of the piece before are checked again together with the next piece."""
    overlap: int | None = None
