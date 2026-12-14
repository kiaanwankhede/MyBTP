import uuid
from typing import Annotated, TypedDict

from langchain_core.messages import BaseMessage, convert


def add_messages(left, right):
    left = [convert(m) for m in (left or [])]
    right = [convert(m) for m in (right if isinstance(right, list) else [right])]
    for m in left + right:
        if not m.id:
            m.id = str(uuid.uuid4())
    ids = {m.id: i for i, m in enumerate(left)}
    out = list(left)
    for m in right:
        if m.id in ids:
            out[ids[m.id]] = m
        else:
            out.append(m)
    return out


class MessagesState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
