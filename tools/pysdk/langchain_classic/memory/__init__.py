"""Memory of the older chains: the messages of a conversation as one text, or as messages. New programs use
RunnableWithMessageHistory of langchain_core."""
from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import get_buffer_string

ChatMessageHistory = InMemoryChatMessageHistory


class ConversationBufferMemory:
    """memory_key: the variable of the prompt. return_messages: messages instead of one text."""

    def __init__(self, memory_key="history", return_messages=False, chat_memory=None, input_key=None, output_key=None, human_prefix="Human", ai_prefix="AI", **kw):
        self.memory_key, self.return_messages, self.chat_memory = memory_key, return_messages, chat_memory or InMemoryChatMessageHistory()
        self.input_key, self.output_key, self.human_prefix, self.ai_prefix = input_key, output_key, human_prefix, ai_prefix

    memory_variables = property(lambda self: [self.memory_key])
    buffer_as_messages = property(lambda self: list(self.chat_memory.messages))
    buffer_as_str = property(lambda self: get_buffer_string(self.buffer_as_messages, self.human_prefix, self.ai_prefix))
    buffer = property(lambda self: self.buffer_as_messages if self.return_messages else self.buffer_as_str)

    def load_memory_variables(self, inputs=None):
        return {self.memory_key: self.buffer}

    def save_context(self, inputs, outputs):
        def one(values, key, other):
            names = [k for k in values if k not in other]
            if key is None and len(names) != 1:
                raise ValueError(f"One {'input' if values is inputs else 'output'} key expected got {names}")
            return values[key or names[0]]
        self.chat_memory.add_user_message(one(inputs, self.input_key, [self.memory_key]))
        self.chat_memory.add_ai_message(one(outputs, self.output_key, []))

    def clear(self):
        self.chat_memory.clear()


class ConversationBufferWindowMemory(ConversationBufferMemory):
    """The last k questions with their answers."""

    def __init__(self, k=5, **kw):
        super().__init__(**kw)
        self.k = k

    buffer_as_messages = property(lambda self: list(self.chat_memory.messages[-2 * self.k:]) if self.k else [])
