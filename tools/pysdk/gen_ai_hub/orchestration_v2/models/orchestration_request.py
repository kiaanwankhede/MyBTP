"""The body of POST /v2/completion."""
from typing import Any

from .base import ABCBaseModel
from .config import (CompletionRequestConfigurationReferenceByIdConfigRef, CompletionRequestConfigurationReferenceByNameScenarioVersionConfigRef,
                     OrchestrationConfig, PartialOrchestrationConfig)
from .message import ChatMessage


class CompletionPostRequest(ABCBaseModel):
    """config is the whole configuration, or with config_ref only the parts that differ from the saved one."""
    config: OrchestrationConfig | PartialOrchestrationConfig | None = None
    config_ref: (CompletionRequestConfigurationReferenceByIdConfigRef | CompletionRequestConfigurationReferenceByNameScenarioVersionConfigRef
                 | None) = None
    placeholder_values: dict[str, Any] | None = None
    messages_history: list[ChatMessage] | None = None

    def check(self):
        if self.config is None and self.config_ref is None:
            raise ValueError("a request needs config, config_ref or both")
        if self.config_ref is None and isinstance(self.config, PartialOrchestrationConfig):
            raise ValueError("a PartialOrchestrationConfig needs config_ref: it only says what is different from a saved configuration")
