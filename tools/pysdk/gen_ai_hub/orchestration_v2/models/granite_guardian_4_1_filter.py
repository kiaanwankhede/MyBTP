"""IBM Granite Guardian 4.1: a model of its own checks every category that is switched on, one call for each."""
from .base import ABCBaseModel


class GraniteGuardian41Categories(ABCBaseModel):
    """harm covers all the others in one call."""
    harm: bool | None = None
    social_bias: bool | None = None
    jailbreak: bool | None = None
    violence: bool | None = None
    profanity: bool | None = None
    sexual_content: bool | None = None
    unethical_behavior: bool | None = None


class GraniteGuardian41Filter(ABCBaseModel):
    """enable_reasoning=True puts the reason next to the verdict in intermediate_results."""
    categories: GraniteGuardian41Categories
    enable_reasoning: bool | None = None
