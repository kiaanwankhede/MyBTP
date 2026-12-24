from __future__ import annotations

from _mybtp.model import Field, Model
from gen_ai_hub.orchestration_v2.models.config import OrchestrationConfig
from .prompt_template import Answer


class OrchestrationConfigPostRequest(Model):
    name: str
    version: str
    scenario: str
    spec: OrchestrationConfig


class OrchestrationConfigPostResponse(Answer):
    message: str
    id: str
    scenario: str | None = None
    name: str | None = None
    version: str | None = None


class OrchestrationConfigGetResponse(Answer):
    id: str
    name: str | None = None
    version: str | None = None
    scenario: str | None = None
    creation_timestamp: str | None = Field(None, alias="creationTimestamp")
    managed_by: str | None = Field(None, alias="managedBy")
    is_version_head: bool | None = Field(None, alias="isVersionHead")
    resource_group_id: str | None = Field(None, alias="resourceGroupId")
    spec: OrchestrationConfig | dict | None = None

    def prepare(self, data):
        """spec is an OrchestrationConfig. What another tool saved with fields that this class does not know stays a dictionary."""
        try:
            return {**data, "spec": OrchestrationConfig.model_validate(data["spec"])}
        except (KeyError, TypeError, ValueError):
            return data


class OrchestrationConfigListResponse(Answer):
    count: int
    resources: list[OrchestrationConfigGetResponse]


class OrchestrationConfigDeleteResponse(Answer):
    message: str
