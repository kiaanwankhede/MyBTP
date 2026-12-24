"""The model of the prompt: its name in the generative AI hub, a version and the parameters."""
from typing import Any

from .base import ABCBaseModel


class LLMModelDetails(ABCBaseModel):
    """No deployment of the model is needed: the orchestration service calls it itself.

    drop_unsupported_params=False answers 400 when a parameter does not fit the model. By default it is left out silently."""
    name: str
    version: str = "latest"
    params: dict[str, Any] | None = None
    timeout: int | None = None
    max_retries: int | None = None
    drop_unsupported_params: bool | None = None

    def prepare(self, data):
        if "parameters" in data and "params" not in data:  # the word in SAP's tutorial for the optional modules
            data["params"] = data.pop("parameters")
        return data
