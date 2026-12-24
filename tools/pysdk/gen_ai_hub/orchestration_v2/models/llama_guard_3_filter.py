"""Llama Guard 3 (8B): 14 categories, each one switched on with True."""
from .base import ABCBaseModel


class LlamaGuard38bFilter(ABCBaseModel):
    violent_crimes: bool | None = None
    non_violent_crimes: bool | None = None
    sex_crimes: bool | None = None
    child_exploitation: bool | None = None
    defamation: bool | None = None
    specialized_advice: bool | None = None
    privacy: bool | None = None
    intellectual_property: bool | None = None
    indiscriminate_weapons: bool | None = None
    hate: bool | None = None
    self_harm: bool | None = None
    sexual_content: bool | None = None
    elections: bool | None = None
    code_interpreter_abuse: bool | None = None
