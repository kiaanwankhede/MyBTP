"""Prompts of several messages. A message is a pair ("system", "text with {variables}"), a message, a template of its own, or a place
for a list of messages: MessagesPlaceholder("history") or ("placeholder", "{history}")."""
from ..messages import AIMessage, BaseMessage, ChatMessage, HumanMessage, SystemMessage, convert, convert_to_messages
from ..prompt_values import ChatPromptValue
from .base import BasePromptTemplate, fill, variables_of
from .prompt import PromptTemplate


class MessagesPlaceholder:
    """The place of a list of messages, for example the older ones of the conversation."""

    def __init__(self, variable_name, *, optional=False, n_messages=None):
        self.variable_name, self.optional, self.n_messages = variable_name, optional, n_messages
        self.input_variables = [] if optional else [variable_name]

    def format_messages(self, **kw):
        given = kw.get(self.variable_name, []) if self.optional else kw[self.variable_name]
        if not isinstance(given, (list, tuple)):
            raise ValueError(f"variable {self.variable_name} should be a list of base messages, got {given} of type {type(given)}")
        return convert_to_messages(given)[-(self.n_messages or 0):]

    def __repr__(self):
        return f"MessagesPlaceholder(variable_name={self.variable_name!r}{', optional=True' if self.optional else ''})"


class _MessageTemplate:
    """A message whose text, or whose list of parts, has variables."""
    message = HumanMessage

    def __init__(self, prompt, template_format="f-string", **kw):
        if isinstance(prompt, PromptTemplate):
            prompt, template_format = prompt.template, prompt.template_format
        self.template, self.template_format, self.kw = prompt, template_format, kw
        self.input_variables = variables_of(prompt, template_format)

    @classmethod
    def from_template(cls, template, template_format="f-string", **kw):
        return cls(template, template_format, **kw)

    def _content(self, kw):
        content = fill(self.template, kw, self.template_format)
        return content if isinstance(content, str) else [{"type": "text", "text": c} if isinstance(c, str) else c for c in content]

    def format(self, **kw):
        return self.message(self._content(kw), **self.kw)

    def format_messages(self, **kw):
        return [self.format(**kw)]

    @property
    def prompt(self):
        return PromptTemplate(self.template, template_format=self.template_format) if isinstance(self.template, str) else self.template

    def __repr__(self):
        return f"{type(self).__name__}(prompt={self.prompt!r}, additional_kwargs={{}})"


class HumanMessagePromptTemplate(_MessageTemplate):
    pass


class AIMessagePromptTemplate(_MessageTemplate):
    message = AIMessage


class SystemMessagePromptTemplate(_MessageTemplate):
    message = SystemMessage


class ChatMessagePromptTemplate(_MessageTemplate):
    message = ChatMessage


_BY_ROLE = {"human": HumanMessagePromptTemplate, "user": HumanMessagePromptTemplate, "ai": AIMessagePromptTemplate, "assistant": AIMessagePromptTemplate,
            "system": SystemMessagePromptTemplate, HumanMessage: HumanMessagePromptTemplate, AIMessage: AIMessagePromptTemplate, SystemMessage: SystemMessagePromptTemplate}


def _template(m, template_format):
    if isinstance(m, (BaseMessage, MessagesPlaceholder, _MessageTemplate, BasePromptTemplate)):
        return m
    if isinstance(m, str):
        return HumanMessagePromptTemplate(m, template_format)
    if isinstance(m, dict) and {"role", "content"} <= set(m):
        m = (m["role"], m["content"])
    if not isinstance(m, (tuple, list)):
        raise NotImplementedError(f"Unsupported message type: {type(m)}")
    if len(m) != 2:
        raise ValueError(f"Expected 2-tuple of (role, template), got {m}")
    role, template = m
    if role == "placeholder":
        name = template if isinstance(template, str) else template[0]
        if not (name.startswith("{") and name.endswith("}")):
            raise ValueError(f"Invalid placeholder template: {name}. Expected a variable name surrounded by curly braces.")
        return MessagesPlaceholder(name[1:-1], optional=True if isinstance(template, str) else template[1])
    if role not in _BY_ROLE:
        raise ValueError(f"Unexpected message type: '{role}'. Use one of 'human', 'user', 'ai', 'assistant', or 'system'.")
    return _BY_ROLE[role](template, template_format)


class ChatPromptTemplate(BasePromptTemplate):
    def __init__(self, messages, *, template_format="f-string", partial_variables=None, input_variables=None, **kw):
        self.messages = [_template(m, template_format) for m in messages]
        self.partial_variables = dict(partial_variables or {})
        self._names()

    def _names(self):
        self.input_variables = sorted({v for m in self.messages for v in getattr(m, "input_variables", ())} - set(self.partial_variables))
        self.optional_variables = [m.variable_name for m in self.messages if isinstance(m, MessagesPlaceholder) and m.optional]

    @classmethod
    def from_messages(cls, messages, template_format="f-string"):
        return cls(messages, template_format=template_format)

    @classmethod
    def from_template(cls, template, **kw):
        return cls([("human", template)], **kw)

    def format_messages(self, **kw):
        values, out = self._values(kw), []
        for m in self.messages:
            out += [m] if isinstance(m, BaseMessage) else m.format_messages(**values)
        return out

    def format_prompt(self, **kw):
        return ChatPromptValue(self.format_messages(**kw))

    def format(self, **kw):
        return self.format_prompt(**kw).to_string()

    def append(self, message):
        self.extend([message])

    def extend(self, messages):
        self.messages += [_template(m, "f-string") for m in messages]
        self._names()

    def __add__(self, other):
        more = other.messages if isinstance(other, ChatPromptTemplate) else other if isinstance(other, (list, tuple)) else [other]
        return ChatPromptTemplate([*self.messages, *more], partial_variables={**self.partial_variables, **getattr(other, "partial_variables", {})})

    def __len__(self):
        return len(self.messages)

    def __getitem__(self, i):
        return ChatPromptTemplate(self.messages[i]) if isinstance(i, slice) else self.messages[i]

    def pretty_repr(self, html=False):
        out = []
        for m in self.messages:
            if isinstance(m, MessagesPlaceholder):
                out.append("============================= Messages Placeholder =============================\n\n{" + m.variable_name + "}")
            else:
                shown = [m] if isinstance(m, BaseMessage) else m.format_messages(**{v: "{" + v + "}" for v in m.input_variables})
                out += [x.pretty_repr() for x in shown]
        return "\n\n".join(out)

    def __repr__(self):
        return f"ChatPromptTemplate(input_variables={self.input_variables}, input_types={{}}, partial_variables={self.partial_variables!r}, messages={self.messages!r})"


class FewShotChatMessagePromptTemplate(BasePromptTemplate):
    """Examples as messages: example_prompt is a ChatPromptTemplate for one example."""

    def __init__(self, example_prompt, examples=None, example_selector=None, input_variables=None, **kw):
        self.example_prompt, self.examples, self.example_selector = example_prompt, list(examples or []), example_selector
        self.input_variables, self.partial_variables = list(input_variables or []), {}

    def format_messages(self, **kw):
        examples = self.example_selector.select_examples(kw) if self.example_selector else self.examples
        return [convert(m) for e in examples for m in self.example_prompt.format_messages(**e)]

    def format_prompt(self, **kw):
        return ChatPromptValue(self.format_messages(**kw))

    def format(self, **kw):
        return self.format_prompt(**kw).to_string()
