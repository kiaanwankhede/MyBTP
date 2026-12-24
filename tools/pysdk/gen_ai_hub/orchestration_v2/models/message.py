"""The messages of a chat. The orchestration service gets them in the template and in the history."""
import json
from enum import Enum
from typing import Literal, Union

from .base import ABCBaseModel, ResponseModel
from .multimodal_items import FilePart, ImagePart, TextPart


class Role(str, Enum):
    SYSTEM = "system"
    USER = "user"
    ASSISTANT = "assistant"
    TOOL = "tool"
    DEVELOPER = "developer"


class SystemMessage(ABCBaseModel):
    """What the model is and how it has to answer."""
    role: Literal[Role.SYSTEM] = Role.SYSTEM
    content: str | list[TextPart]


class DeveloperChatMessage(ABCBaseModel):
    """The system message of OpenAI's reasoning models."""
    role: Literal[Role.DEVELOPER] = Role.DEVELOPER
    content: str | list[TextPart]


class UserMessage(ABCBaseModel):
    """The question. content is a text, or a list with texts, pictures (ImageItem) and files (FileItem)."""
    role: Literal[Role.USER] = Role.USER
    content: str | list[TextPart | ImagePart | FilePart]

    def prepare(self, data):
        if isinstance(data.get("content"), (list, tuple)):
            data["content"] = [TextPart(text=x) if isinstance(x, str) else x.part() if hasattr(x, "part") else x for x in data["content"]]
        return data


class FunctionCall(ResponseModel):
    """What the model wants to call. arguments is a text with JSON."""
    name: str | None = None
    arguments: str = ""

    def parse_arguments(self):
        """The arguments as a dictionary, ready for tool.execute(**arguments)."""
        return json.loads(self.arguments or "{}")


class MessageToolCall(ResponseModel):
    id: str | None = None
    type: str = "function"
    function: FunctionCall


class ReasoningBlock(ResponseModel):
    """One thought of the model. Send the blocks back unchanged when the chat goes on: the signature proves that nobody edited them."""
    content: str | None = None
    signature: str | None = None


class AssistantMessage(ABCBaseModel):
    """An answer of the model, in an example (few-shot) or in the history."""
    role: Literal[Role.ASSISTANT] = Role.ASSISTANT
    content: str | list[TextPart] | None = None
    refusal: str | None = None
    tool_calls: list[MessageToolCall] | None = None
    reasoning_content: list[ReasoningBlock] | None = None


class ResponseChatMessage(ResponseModel):
    """The answer in result.final_result.choices[0].message."""
    role: Literal[Role.ASSISTANT] = Role.ASSISTANT
    content: str | None = None
    refusal: str | None = None
    tool_calls: list[MessageToolCall] | None = None
    reasoning_content: list[ReasoningBlock] | None = None


class ToolChatMessage(ABCBaseModel):
    """What a tool gave back. tool_call_id is the id of the call that it answers."""
    role: Literal[Role.TOOL] = Role.TOOL
    tool_call_id: str
    content: str | list[TextPart]


ChatMessage = Union[SystemMessage, UserMessage, AssistantMessage, ToolChatMessage, DeveloperChatMessage, ResponseChatMessage]
