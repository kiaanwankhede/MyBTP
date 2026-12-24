"""What a prompt gives to the model: a text or a list of messages."""
from .messages import HumanMessage, get_buffer_string


class PromptValue:
    def __eq__(self, other):
        return type(self) is type(other) and self.__dict__ == other.__dict__


class StringPromptValue(PromptValue):
    def __init__(self, text):
        self.text = text

    def to_string(self):
        return self.text

    def to_messages(self):
        return [HumanMessage(self.text)]

    def __repr__(self):
        return f"StringPromptValue(text={self.text!r})"

    def __str__(self):
        return f"text={self.text!r}"


class ChatPromptValue(PromptValue):
    def __init__(self, messages):
        self.messages = list(messages)

    def to_messages(self):
        return list(self.messages)

    def to_string(self):
        return get_buffer_string(self.messages)

    def __repr__(self):
        return f"ChatPromptValue(messages={self.messages!r})"

    def __str__(self):
        return f"messages={self.messages!r}"
