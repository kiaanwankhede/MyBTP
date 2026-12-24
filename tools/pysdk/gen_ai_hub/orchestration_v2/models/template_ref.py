"""A template that is saved in the prompt registry, instead of one in the program."""
from .base import ABCBaseModel


class TemplateRefByID(ABCBaseModel):
    """scope "tenant" (the default) or "resource_group": where the template was saved."""
    id: str
    scope: str | None = None


class TemplateRefByScenarioNameVersion(ABCBaseModel):
    scenario: str
    name: str
    version: str
    scope: str | None = None


class TemplateRef(ABCBaseModel):
    template_ref: TemplateRefByID | TemplateRefByScenarioNameVersion
