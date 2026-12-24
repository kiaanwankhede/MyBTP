"""Templates with {variables}. {{ and }} stand for braces. template_format="mustache" has {{variables}} instead."""
import re
from string import Formatter

from ..runnables import Runnable

HELP = "https://docs.langchain.com/oss/python/langchain/errors/INVALID_PROMPT_INPUT"


def variables_of(template, template_format="f-string"):
    """The names in a template, or in all texts of a list of content parts."""
    if isinstance(template, dict):
        return sorted({v for x in template.values() for v in variables_of(x, template_format)})
    if isinstance(template, (list, tuple)):
        return sorted({v for x in template for v in variables_of(x, template_format)})
    if not isinstance(template, str):
        return []
    if template_format == "mustache":
        return sorted(set(re.findall(r"\{\{\{?&?\s*([\w.]+)\s*\}?\}\}", template)))
    if template_format != "f-string":
        raise ValueError(f"Unsupported template format: {template_format}")
    return sorted({name for _, name, _, _ in Formatter().parse(template) if name is not None})


def fill(template, values, template_format="f-string"):
    if isinstance(template, dict):
        return {k: fill(x, values, template_format) for k, x in template.items()}
    if isinstance(template, (list, tuple)):
        return [fill(x, values, template_format) for x in template]
    if not isinstance(template, str):
        return template
    if template_format == "mustache":
        return re.sub(r"\{\{\{?&?\s*([\w.]+)\s*\}?\}\}", lambda m: str(values.get(m.group(1), "")), template)
    return Formatter().vformat(template, (), values)


class BasePromptTemplate(Runnable):
    """input_variables: what a call has to give. partial_variables: values, or functions for a value, that are known before."""
    input_variables = ()
    optional_variables = ()
    partial_variables = {}

    def _values(self, given):
        return {**{k: v() if callable(v) else v for k, v in self.partial_variables.items()}, **given}

    def _checked(self, input):
        if not isinstance(input, dict):
            if len(self.input_variables) != 1:
                raise TypeError(f"Expected mapping type as input to {type(self).__name__}. Received {type(input)}.")
            input = {self.input_variables[0]: input}
        missing = sorted(set(self.input_variables) - set(input))
        if missing:
            raise KeyError(f"Input to {type(self).__name__} is missing variables { {*missing} }.  Expected: {list(self.input_variables)} Received: {list(input)}\n"
                           f"Note: if you intended {{{missing[0]}}} to be part of the string and not a variable, please escape it with double curly braces like: "
                           f"'{{{{{missing[0]}}}}}'.\nFor troubleshooting, visit: {HELP} ")
        return input

    def invoke(self, input, config=None, **kw):
        return self.format_prompt(**self._checked(input))

    def format_prompt(self, **kw):
        raise NotImplementedError

    def partial(self, **kw):
        """A copy of the prompt in which these variables have their value."""
        import copy
        new = copy.copy(self)
        new.partial_variables = {**self.partial_variables, **kw}
        new.input_variables = [v for v in self.input_variables if v not in kw]
        return new

    def pretty_repr(self, html=False):
        return self.format(**{v: "{" + v + "}" for v in self.input_variables})

    def pretty_print(self):
        print(self.pretty_repr())
