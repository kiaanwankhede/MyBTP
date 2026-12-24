"""Where the messages of a conversation are kept between two calls."""
from .messages import AIMessage, HumanMessage, convert, get_buffer_string


class BaseChatMessageHistory:
    """Subclasses keep the messages somewhere: messages, add_messages(list) and clear()."""
    messages = []

    def add_message(self, message):
        self.add_messages([message])

    def add_messages(self, messages):
        for m in messages:
            self.add_message(m)

    def add_user_message(self, message):
        self.add_message(message if isinstance(message, HumanMessage) else HumanMessage(message))

    def add_ai_message(self, message):
        self.add_message(message if isinstance(message, AIMessage) else AIMessage(message))

    def clear(self):
        raise NotImplementedError

    async def aget_messages(self):
        return self.messages

    async def aadd_messages(self, messages):
        self.add_messages(messages)

    async def aclear(self):
        self.clear()

    def __str__(self):
        return get_buffer_string(self.messages)


class InMemoryChatMessageHistory(BaseChatMessageHistory):
    def __init__(self, messages=None):
        self.messages = [convert(m) for m in messages or []]

    def add_message(self, message):
        self.messages.append(message)

    def add_messages(self, messages):
        self.messages.extend(messages)

    def clear(self):
        self.messages = []

    def __repr__(self):
        return f"InMemoryChatMessageHistory(messages={self.messages!r})"
