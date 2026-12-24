"""The messages of a chat. The content is a text or a list of parts (text, picture, thoughts); a message of the model also has its
tool calls and the number of tokens."""
import json
import uuid

from ..utils.json import parse_partial_json


class BaseMessage:
    type = "base"
    _more = ()  # fields of the subclass, in the order of repr

    def __init__(self, content="", **kw):
        self.content = content
        self.additional_kwargs = dict(kw.pop("additional_kwargs", None) or {})
        self.response_metadata = dict(kw.pop("response_metadata", None) or {})
        self.name = kw.pop("name", None)
        self.id = kw.pop("id", None)
        self.__dict__.update(kw)

    @property
    def text(self):
        """The text of the message, without pictures, thoughts and tool calls."""
        if isinstance(self.content, str):
            return self.content
        return "".join(c if isinstance(c, str) else c.get("text", "") for c in self.content if isinstance(c, str) or c.get("type", "text") == "text")

    @property
    def content_blocks(self):
        """The content as a list of blocks that look the same for every provider."""
        out = []
        for c in [self.content] if isinstance(self.content, str) else self.content:
            c = {"type": "text", "text": c} if isinstance(c, str) else c
            kind = c.get("type")
            if kind in ("thinking", "reasoning_content"):
                told = c.get("thinking") or c.get("reasoning_content")
                out.append({"type": "reasoning", "reasoning": told if isinstance(told, str) else (told or {}).get("text", "")})
            elif kind == "image_url":
                url = c["image_url"]
                out.append({"type": "image", "url": url["url"] if isinstance(url, dict) else url})
            elif kind != "text" or c.get("text"):
                out.append(c)
        return out + [{"type": "tool_call", "name": t["name"], "args": t["args"], "id": t["id"]} for t in getattr(self, "tool_calls", None) or []]

    def _shown(self):
        first = [("content", self.content), ("additional_kwargs", self.additional_kwargs), ("response_metadata", self.response_metadata)]
        return first + [(k, getattr(self, k)) for k in ("name", "id") if getattr(self, k)] + [(k, getattr(self, k)) for k in self._more if getattr(self, k) is not None]

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={v!r}' for k, v in self._shown())})"

    def __str__(self):
        return " ".join(f"{k}={v!r}" for k, v in self._shown())

    def __eq__(self, other):
        return type(self) is type(other) and self.__dict__ == other.__dict__

    def model_dump(self, **_):
        return {**self.__dict__, "type": self.type}

    def pretty_repr(self, html=False):
        title = f" {self.type.capitalize()} Message "
        line = "=" * ((80 - len(title)) // 2)
        head = line + title + line + ("=" if len(title) % 2 else "")
        return head + (f"\nName: {self.name}" if self.name else "") + f"\n\n{self.content}"

    def pretty_print(self):
        print(self.pretty_repr())

    def to_openai(self):
        """The message as the API of OpenAI wants it."""
        role = {"human": "user", "ai": "assistant", "system": "system", "tool": "tool"}.get(self.type) or getattr(self, "role", "user")
        d = {"role": role, "content": self.text if self.type == "ai" else _openai_parts(self.content)}  # thoughts stay out of the request
        if self.type == "tool":
            d["tool_call_id"] = self.tool_call_id
        if self.type == "ai" and self.tool_calls:
            d["tool_calls"] = [{"id": t["id"], "type": "function", "function": {"name": t["name"], "arguments": json.dumps(t["args"])}} for t in self.tool_calls]
        return d


def _openai_parts(content):
    """Pictures in the standard form ({"type": "image", "url" or "base64"}) become image_url parts."""
    if isinstance(content, str):
        return content
    out = []
    for c in content:
        if isinstance(c, dict) and c.get("type") == "image":
            c = {"type": "image_url", "image_url": {"url": c.get("url") or f"data:{c.get('mime_type', 'image/png')};base64,{c.get('base64') or c.get('data')}"}}
        elif isinstance(c, dict) and c.get("type") == "image_url" and isinstance(c["image_url"], str):
            c = {"type": "image_url", "image_url": {"url": c["image_url"]}}
        out.append({"type": "text", "text": c} if isinstance(c, str) else c)
    return out


class HumanMessage(BaseMessage):
    type = "human"


class SystemMessage(BaseMessage):
    type = "system"


class ChatMessage(BaseMessage):
    type = "chat"
    _more = ("role",)

    def __init__(self, content="", role="user", **kw):
        super().__init__(content, role=role, **kw)


class AIMessage(BaseMessage):
    type = "ai"
    _more = ("tool_calls", "invalid_tool_calls", "usage_metadata")

    def __init__(self, content="", tool_calls=None, usage_metadata=None, invalid_tool_calls=None, **kw):
        super().__init__(content, **kw)
        self.tool_calls = [{"name": t["name"], "args": t["args"], "id": t.get("id"), "type": "tool_call"} for t in tool_calls or []]
        self.invalid_tool_calls, self.usage_metadata = list(invalid_tool_calls or []), usage_metadata

    def pretty_repr(self, html=False):
        lines = [super().pretty_repr()]
        if self.tool_calls:
            lines.append("Tool Calls:")
        for t in self.tool_calls:
            lines += [f"  {t['name']} ({t['id']})", f" Call ID: {t['id']}", "  Args:"] + [f"    {k}: {v}" for k, v in t["args"].items()]
        return "\n".join(lines)


class AIMessageChunk(AIMessage):
    """A piece of a streamed answer. Pieces can be added: first + second. The arguments of a tool call arrive as pieces of JSON
    (tool_call_chunks); tool_calls has what is readable so far."""
    _more = ("tool_calls", "invalid_tool_calls", "usage_metadata", "tool_call_chunks")

    def __init__(self, content="", tool_call_chunks=None, tool_calls=None, **kw):
        self.tool_call_chunks = [{"name": None, "args": None, "id": None, "index": None, "type": "tool_call_chunk", **c} for c in tool_call_chunks or []]
        if tool_call_chunks and not tool_calls:
            read = [(c, parse_partial_json(c["args"] or "{}")) for c in self.tool_call_chunks]
            tool_calls = [{"name": c["name"] or "", "args": args, "id": c["id"]} for c, args in read if isinstance(args, dict)]
        super().__init__(content, tool_calls=tool_calls, **kw)

    def __add__(self, other):
        chunks = [dict(c) for c in self.tool_call_chunks]
        for c in other.tool_call_chunks:
            same = next((x for x in chunks if c["index"] is not None and x["index"] == c["index"]), None)
            if same is None:
                chunks.append(dict(c))
            else:
                same.update(name=(same["name"] or "") + (c["name"] or "") or None, args=(same["args"] or "") + (c["args"] or ""), id=same["id"] or c["id"])
        calls = None if chunks else self.tool_calls + other.tool_calls
        return AIMessageChunk(_joined(self.content, other.content), tool_call_chunks=chunks, tool_calls=calls, id=self.id or other.id,
                              usage_metadata=_summed(self.usage_metadata, other.usage_metadata),
                              response_metadata={**self.response_metadata, **other.response_metadata}, additional_kwargs={**self.additional_kwargs, **other.additional_kwargs})


def _joined(a, b):
    """The content of two pieces. Parts of a list with the same index belong together."""
    if isinstance(a, str) and isinstance(b, str):
        return a + b
    before, new = ([x] if isinstance(x, str) and x else x or [] for x in (a, b))
    out = [dict(x) if isinstance(x, dict) else x for x in before]
    for part in new:
        same = next((x for x in out if isinstance(x, dict) and isinstance(part, dict) and part.get("index") is not None and x.get("index") == part["index"]), None)
        if same is None:
            out.append(part)
            continue
        for k, v in part.items():
            same[k] = same[k] + v if k not in ("type", "index", "id") and isinstance(v, str) and isinstance(same.get(k), str) else v
    return out


def _summed(a, b):
    """The tokens of two pieces."""
    if not a or not b:
        return a or b
    return {k: _summed(a.get(k), v) if isinstance(v, dict) else (a.get(k) or 0) + v for k, v in {**a, **b}.items()}


class ToolMessage(BaseMessage):
    """What a tool answered to the call with this ID. artifact: data for the program that the model does not see."""
    type = "tool"

    def __init__(self, content="", tool_call_id=None, artifact=None, status="success", **kw):
        super().__init__(content, **kw)
        self.tool_call_id, self.artifact, self.status = tool_call_id or str(uuid.uuid4()), artifact, status

    def _shown(self):
        out = [("content", self.content)] + [(k, getattr(self, k)) for k in ("name", "id") if getattr(self, k)] + [("tool_call_id", self.tool_call_id)]
        return out + [(k, v) for k, v in (("artifact", self.artifact), ("status", self.status)) if v not in (None, "success")]


class RemoveMessage(BaseMessage):
    """Tells add_messages of LangGraph to drop the message with this ID."""
    type = "remove"

    def __init__(self, id, **kw):
        super().__init__("", id=id, **kw)


AnyMessage = BaseMessage
_KINDS = {"human": HumanMessage, "user": HumanMessage, "ai": AIMessage, "assistant": AIMessage, "system": SystemMessage, "developer": SystemMessage,
          "tool": ToolMessage}


def convert(m):
    """A message from a text, a pair (role, content) or a dictionary with role and content."""
    if isinstance(m, BaseMessage):
        return m
    if isinstance(m, str):
        return HumanMessage(m)
    if isinstance(m, (tuple, list)) and len(m) == 2:
        m = {"role": m[0], "content": m[1]}
    if not isinstance(m, dict):
        raise NotImplementedError(f"Unsupported message type: {type(m)}")
    m = dict(m)
    role, content = m.pop("role", None) or m.pop("type", None), m.pop("content", None) or ""
    if role not in _KINDS:
        raise ValueError(f"Unexpected message type: '{role}'. Use one of 'human', 'user', 'ai', 'assistant', 'function', 'tool', 'system', or 'developer'.")
    calls = m.pop("tool_calls", None)
    if calls:
        m["tool_calls"] = [{"name": c["function"]["name"], "args": json.loads(c["function"].get("arguments") or "{}"), "id": c.get("id")} if "function" in c else c for c in calls]
    return _KINDS[role](content, **{k: v for k, v in m.items() if v is not None})


def convert_to_messages(messages):
    if hasattr(messages, "to_messages"):
        return messages.to_messages()
    return [convert(m) for m in messages]


def convert_to_openai_messages(messages):
    return [convert(m).to_openai() for m in messages]


def get_buffer_string(messages, human_prefix="Human", ai_prefix="AI"):
    """The conversation as one text, a line for each message."""
    names = {"human": human_prefix, "ai": ai_prefix, "system": "System", "tool": "Tool"}
    return "\n".join(f"{names.get(m.type, m.type)}: {m.text}" for m in convert_to_messages(messages))


def filter_messages(messages, *, include_types=None, exclude_types=None, include_names=None, exclude_names=None):
    def named(m, kinds):
        return any(m.type == k or (isinstance(k, type) and isinstance(m, k)) for k in kinds or [])
    return [m for m in convert_to_messages(messages) if not named(m, exclude_types) and m.name not in (exclude_names or []) and
            (not include_types and not include_names or named(m, include_types) or m.name in (include_names or []))]


def trim_messages(messages, *, max_tokens, token_counter=len, strategy="last", include_system=False, start_on=None, end_on=None, allow_partial=False):
    """The newest messages that fit into max_tokens (strategy "first": the oldest). token_counter: a model, a function, or len for the
    number of messages. start_on="human" lets the rest begin with a message of the user."""
    messages = convert_to_messages(messages)
    count = (lambda ms: sum(token_counter.get_num_tokens(m.text) + 3 for m in ms)) if hasattr(token_counter, "get_num_tokens") else token_counter
    if token_counter == "approximate":
        count = count_tokens_approximately
    system = messages[:1] if include_system and strategy == "last" and messages and messages[0].type == "system" else []
    rest = messages[len(system):]

    def of(m, kinds):
        return any(m.type == k or (isinstance(k, type) and isinstance(m, k)) for k in ([kinds] if isinstance(kinds, (str, type)) else kinds))
    while rest and count(system + rest) > max_tokens:
        rest = rest[1:] if strategy == "last" else rest[:-1]
    while rest and start_on and not of(rest[0], start_on):
        rest = rest[1:]
    while rest and end_on and not of(rest[-1], end_on):
        rest = rest[:-1]
    return system + rest


def count_tokens_approximately(messages):
    return sum(len(m.text) // 4 + 4 for m in convert_to_messages(messages))


def messages_to_dict(messages):
    return [{"type": m.type, "data": m.model_dump()} for m in messages]


def messages_from_dict(messages):
    return [_KINDS[m["type"]](**{k: v for k, v in m["data"].items() if k != "type"}) for m in messages]
