from __future__ import annotations

from typing import Any

from _mybtp.model import Field, Model, plain


class Answer(Model):
    """An answer of the registry. New fields of the service are kept."""
    extra = "allow"


class PromptTemplate(Model):
    """One message: role (system, user, assistant) and content, a text with placeholders ({{?name}}) or a list of parts."""
    role: str
    content: str | list[Any]

    def check(self):
        if isinstance(self.content, list) and any(not (p if isinstance(p, dict) else plain(p)).get("type") for p in self.content):
            raise ValueError('every part of the content needs a type, for example {"type": "text", "text": "..."}')


class PromptTemplateSpec(Model):
    template: list[PromptTemplate]
    defaults: dict | None = Field(factory=dict)
    additional_fields: dict | None = None
    response_format: Any = None
    tools: list[Any] | None = None

    def prepare(self, data):
        """The messages of gen_ai_hub.orchestration_v2 (SystemMessage, UserMessage) are fine, too."""
        given = data.get("template")
        return {**data, "template": [m if isinstance(m, (PromptTemplate, dict)) else plain(m) for m in given]} if isinstance(given, (list, tuple)) else data


class PromptTemplatePostRequest(Model):
    name: str
    version: str
    scenario: str
    spec: PromptTemplateSpec


class PromptTemplatePostResponse(Answer):
    message: str
    id: str
    scenario: str | None = None
    name: str | None = None
    version: str | None = None


class PromptTemplateGetResponse(Answer):
    id: str
    name: str | None = None
    version: str | None = None
    scenario: str | None = None
    creation_timestamp: str | None = Field(None, alias="creationTimestamp")
    managed_by: str | None = Field(None, alias="managedBy")
    is_version_head: bool | None = Field(None, alias="isVersionHead")
    spec: PromptTemplateSpec | None = None

    def prepare(self, data):
        spec = data.get("spec")
        return {**data, "spec": {k: v for k, v in spec.items() if k != "additionalFields"}} if isinstance(spec, dict) else data


class PromptTemplateListResponse(Answer):
    count: int
    resources: list[PromptTemplateGetResponse]


class PromptTemplateDeleteResponse(Answer):
    message: str


class PromptTemplateSubstitutionRequest(Model):
    input_params: dict = Field(alias="inputParams")


class PromptTemplateSubstitutionResponse(Answer):
    parsed_prompt: list[PromptTemplate] = Field(alias="parsedPrompt")
    resource: PromptTemplateGetResponse | None = None
