from ..prompt_values import StringPromptValue
from .base import BasePromptTemplate, fill, variables_of


class PromptTemplate(BasePromptTemplate):
    """A text with variables: PromptTemplate.from_template("Tell me a joke about {topic}")"""

    def __init__(self, template, input_variables=None, template_format="f-string", partial_variables=None, **kw):
        self.template, self.template_format, self.partial_variables = template, template_format, dict(partial_variables or {})
        self.input_variables = [v for v in variables_of(template, template_format) if v not in self.partial_variables]

    @classmethod
    def from_template(cls, template, *, template_format="f-string", partial_variables=None, **kw):
        return cls(template, template_format=template_format, partial_variables=partial_variables)

    @classmethod
    def from_file(cls, template_file, encoding=None, **kw):
        with open(template_file, encoding=encoding or "utf-8") as f:
            return cls(f.read(), **kw)

    def format(self, **kw):
        return fill(self.template, self._values(kw), self.template_format)

    def format_prompt(self, **kw):
        return StringPromptValue(self.format(**kw))

    def __add__(self, other):
        return PromptTemplate(self.template + (other if isinstance(other, str) else other.template), template_format=self.template_format, partial_variables=self.partial_variables)

    def __repr__(self):
        return f"PromptTemplate(input_variables={list(self.input_variables)}, input_types={{}}, partial_variables={self.partial_variables!r}, template={self.template!r})"


class FewShotPromptTemplate(BasePromptTemplate):
    """Examples between a prefix and a suffix. example_prompt formats one example."""

    def __init__(self, example_prompt, suffix, examples=None, example_selector=None, prefix="", example_separator="\n\n", input_variables=None, partial_variables=None, **kw):
        self.example_prompt, self.suffix, self.prefix, self.examples = example_prompt, suffix, prefix, list(examples or [])
        self.example_selector, self.example_separator, self.partial_variables = example_selector, example_separator, dict(partial_variables or {})
        self.input_variables = [v for v in variables_of(prefix + suffix) if v not in self.partial_variables]

    def format(self, **kw):
        values = self._values(kw)
        examples = self.example_selector.select_examples(values) if self.example_selector else self.examples
        parts = [self.prefix, *(self.example_prompt.format(**e) for e in examples), self.suffix]
        return self.example_separator.join([fill(self.prefix, values)] * bool(self.prefix) + parts[1:-1] + [fill(self.suffix, values)])

    def format_prompt(self, **kw):
        return StringPromptValue(self.format(**kw))
