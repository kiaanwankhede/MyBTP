"""The prompt: messages with placeholders like {{?name}}, their defaults, the form of the answer and the tools."""
from typing import Any

from .base import ABCBaseModel
from .llm_model_details import LLMModelDetails
from .message import AssistantMessage, ChatMessage, SystemMessage, UserMessage  # noqa: F401
from .response_format import ResponseFormatJsonObject, ResponseFormatJsonSchema, ResponseFormatText
from .template_ref import TemplateRef, TemplateRefByID, TemplateRefByScenarioNameVersion
from .tools import ChatCompletionTool, FunctionTool


class Template(ABCBaseModel):
    """tools takes FunctionTool objects, functions with the decorator @function_tool(), or dictionaries with a JSON Schema."""
    template: list[ChatMessage]
    defaults: dict[str, Any] | None = None
    response_format: ResponseFormatText | ResponseFormatJsonObject | ResponseFormatJsonSchema | None = None
    tools: list[FunctionTool | ChatCompletionTool | dict[str, Any]] | None = None


def by_reference(data):
    """A reference to a saved template goes into the JSON as prompt.template_ref."""
    if isinstance(data.get("prompt"), (TemplateRefByID, TemplateRefByScenarioNameVersion)):
        data["prompt"] = TemplateRef(template_ref=data["prompt"])
    return data


class PromptTemplatingModuleConfig(ABCBaseModel):
    """prompt can be missing when all messages come with history=... in run()."""
    prompt: Template | TemplateRef | None = None
    model: LLMModelDetails

    def prepare(self, data):
        return by_reference(data)
