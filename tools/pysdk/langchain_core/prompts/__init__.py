import re

from ..messages import AIMessage, HumanMessage, SystemMessage, BaseMessage, convert
from ..runnables import Runnable


def _vars(t):
    return sorted(set(re.findall(r"(?<!\{)\{([A-Za-z_][A-Za-z0-9_]*)\}(?!\})", t)))


def _fmt(t, kw):
    missing = [v for v in _vars(t) if v not in kw]
    if missing:
        raise KeyError(f"Input to PromptTemplate is missing variables {missing}.  Expected: {_vars(t)} Received: {sorted(kw)}")
    return t.format(**{k: kw[k] for k in _vars(t)}) if _vars(t) else t.replace("{{", "{").replace("}}", "}")


class StringPromptValue:
    def __init__(self, text):
        self.text = text

    def to_string(self):
        return self.text

    def to_messages(self):
        return [HumanMessage(self.text)]

    def __repr__(self):
        return f"StringPromptValue(text={self.text!r})"


class ChatPromptValue:
    def __init__(self, messages):
        self.messages = messages

    def to_messages(self):
        return self.messages

    def to_string(self):
        return "\n".join(f"{ {'human': 'Human', 'ai': 'AI', 'system': 'System'}.get(m.type, m.type)}: {m.content}" for m in self.messages)

    def __repr__(self):
        return f"ChatPromptValue(messages={self.messages!r})"


class PromptTemplate(Runnable):
    def __init__(self, template, input_variables=None, **kw):
        self.template = template
        self.input_variables = input_variables or _vars(template)

    @classmethod
    def from_template(cls, template, **kw):
        return cls(template)

    def format(self, **kw):
        return _fmt(self.template, kw)

    def invoke(self, input, config=None, **kw):
        if not isinstance(input, dict):
            input = {self.input_variables[0]: input} if self.input_variables else {}
        return StringPromptValue(self.format(**input))


class MessagesPlaceholder:
    def __init__(self, variable_name, optional=False):
        self.variable_name = variable_name
        self.optional = optional


class ChatPromptTemplate(Runnable):
    def __init__(self, messages):
        self.messages = messages
        vs = set()
        for m in messages:
            if isinstance(m, MessagesPlaceholder):
                vs.add(m.variable_name)
            elif isinstance(m, tuple):
                vs.update(_vars(m[1]))
        self.input_variables = sorted(vs)

    @classmethod
    def from_messages(cls, messages):
        return cls(list(messages))

    @classmethod
    def from_template(cls, template, **kw):
        return cls([("human", template)])

    def format_messages(self, **kw):
        out = []
        for m in self.messages:
            if isinstance(m, MessagesPlaceholder):
                v = kw.get(m.variable_name)
                if v is None and not m.optional:
                    raise KeyError(f"Missing value for MessagesPlaceholder {m.variable_name}")
                out += [convert(x) for x in (v or [])]
            elif isinstance(m, BaseMessage):
                out.append(m)
            else:
                role, t = m
                out.append(convert((role, _fmt(t, kw))))
        return out

    def invoke(self, input, config=None, **kw):
        if not isinstance(input, dict):
            input = {self.input_variables[0]: input} if self.input_variables else {}
        return ChatPromptValue(self.format_messages(**input))

    def format(self, **kw):
        return ChatPromptValue(self.format_messages(**kw)).to_string()
