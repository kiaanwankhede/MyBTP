import json
import uuid


class BaseMessage:
    type = "base"

    def __init__(self, content="", **kw):
        self.content = content
        self.additional_kwargs = kw.pop("additional_kwargs", {})
        self.response_metadata = kw.pop("response_metadata", {})
        self.name = kw.pop("name", None)
        self.id = kw.pop("id", None)
        for k, v in kw.items():
            setattr(self, k, v)

    @property
    def text(self):
        """The text of the message, without pictures, thoughts and tool calls."""
        if isinstance(self.content, str):
            return self.content
        return "".join(c if isinstance(c, str) else c.get("text", "") for c in self.content if isinstance(c, str) or c.get("type", "text") == "text")

    def pretty_print(self):
        title = {"human": "Human Message", "ai": "Ai Message", "system": "System Message", "tool": "Tool Message"}.get(self.type, self.type)
        print(f"{'=' * 32} {title} {'=' * 32}\n")
        if getattr(self, "tool_calls", None):
            print("Tool Calls:")
            for tc in self.tool_calls:
                print(f"  {tc['name']} ({tc['id']})\n Call ID: {tc['id']}\n  Args:")
                for k, v in tc["args"].items():
                    print(f"    {k}: {v}")
        else:
            print(self.content)

    def __repr__(self):
        extra = ""
        if getattr(self, "tool_calls", None):
            extra = f", tool_calls={self.tool_calls!r}"
        return f"{type(self).__name__}(content={self.content!r}{extra})"

    def to_openai(self):
        role = {"human": "user", "ai": "assistant", "system": "system", "tool": "tool"}.get(self.type, "user")
        d = {"role": role, "content": self.text if self.type == "ai" else self.content}  # thoughts stay out of the request
        if self.type == "tool":
            d["tool_call_id"] = self.tool_call_id
        if self.type == "ai" and getattr(self, "tool_calls", None):
            d["tool_calls"] = [{"id": t["id"], "type": "function", "function": {"name": t["name"], "arguments": json.dumps(t["args"])}} for t in self.tool_calls]
        return d


class HumanMessage(BaseMessage):
    type = "human"


class SystemMessage(BaseMessage):
    type = "system"


class AIMessage(BaseMessage):
    type = "ai"

    def __init__(self, content="", tool_calls=None, usage_metadata=None, **kw):
        super().__init__(content, **kw)
        self.tool_calls = tool_calls or []
        self.usage_metadata = usage_metadata


class AIMessageChunk(AIMessage):
    pass


class ToolMessage(BaseMessage):
    type = "tool"

    def __init__(self, content="", tool_call_id=None, **kw):
        super().__init__(content, **kw)
        self.tool_call_id = tool_call_id or str(uuid.uuid4())


ChatMessage = BaseMessage


def convert(m):
    if isinstance(m, BaseMessage):
        return m
    if isinstance(m, str):
        return HumanMessage(m)
    if isinstance(m, (tuple, list)) and len(m) == 2:
        role, content = m
        return {"human": HumanMessage, "user": HumanMessage, "ai": AIMessage, "assistant": AIMessage,
                "system": SystemMessage}.get(role, HumanMessage)(content)
    if isinstance(m, dict):
        role = m.get("role", "user")
        if role == "tool":
            return ToolMessage(m.get("content", ""), tool_call_id=m.get("tool_call_id"))
        return convert((role, m.get("content", "")))
    raise ValueError(f"Cannot convert {m!r} to a message")


def convert_to_messages(ms):
    return [convert(m) for m in ms]


AnyMessage = BaseMessage
