from .base import JSONSerializable


class Message(JSONSerializable):
    role = "user"

    def __init__(self, content, role=None):
        self.content = content
        if role:
            self.role = role

    def to_dict(self):
        return {"role": getattr(self.role, "value", self.role), "content": self.content}


class SystemMessage(Message):
    role = "system"


class UserMessage(Message):
    role = "user"


class AssistantMessage(Message):
    role = "assistant"


class ToolMessage(Message):
    role = "tool"

    def __init__(self, content, tool_call_id=None):
        super().__init__(content)
        self.tool_call_id = tool_call_id

    def to_dict(self):
        return {"role": "tool", "content": self.content, "tool_call_id": self.tool_call_id}
