"""Azure AI Content Safety: four categories, each with the highest severity that still passes."""
from enum import Enum

from .base import ABCBaseModel


class AzureThreshold(int, Enum):
    """The highest severity that passes: 0 lets only safe texts through, 6 lets everything through."""
    ALLOW_SAFE = 0
    ALLOW_SAFE_LOW = 2
    ALLOW_SAFE_LOW_MEDIUM = 4
    ALLOW_ALL = 6


class AzureContentFilter(ABCBaseModel):
    hate: AzureThreshold | None = None
    self_harm: AzureThreshold | None = None
    sexual: AzureThreshold | None = None
    violence: AzureThreshold | None = None


class AzureContentSafetyInput(AzureContentFilter):
    """For the prompt. prompt_shield also looks for prompt injection and jailbreaks."""
    prompt_shield: bool | None = None


class AzureContentSafetyOutput(AzureContentFilter):
    """For the answer. protected_material_code also looks for source code from public repositories."""
    protected_material_code: bool | None = None
