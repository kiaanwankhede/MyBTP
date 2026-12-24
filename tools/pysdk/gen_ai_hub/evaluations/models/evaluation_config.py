from __future__ import annotations

from .dataset_config import Dataset
from .metric_config import MetricConfig
from .show import Shown


class EvaluationConfig(Shown):
    """One evaluation: what to test, on which rows, and how to measure the answers.

    What to test is either a prompt with a model (llm and template) or a saved orchestration configuration
    (orchestration_registry_reference), not both.

    Parameters
    ----------
    metrics : list[MetricConfig]
        How to measure the answers. At least one.
    dataset_config : Dataset
        The rows: a CSV, JSON or JSONL file.
    llm : LLMModelDetails, optional
        The model that answers the prompt, for example LLMModelDetails(name="gpt-5-mini", version="latest").
    template : PromptTemplateSpec or TemplateRef, optional
        The prompt with its variables ({{?name}}): written here, or saved in the prompt registry.
    orchestration_registry_reference : str, optional
        A configuration of the orchestration registry: its ID, its name, or "scenario/name:version". It brings its own prompt and model.
    template_variable_mapping : dict[str, str], optional
        {"variable of the prompt": "column of the dataset"}. Only needed when the names differ."""

    def __init__(self, metrics: list[MetricConfig], dataset_config: Dataset, llm=None, template=None,
                 orchestration_registry_reference: str | None = None, template_variable_mapping: dict[str, str] | None = None):
        self.metrics = metrics
        self.dataset_config = dataset_config
        self.llm = llm
        self.template = template
        self.orchestration_registry_reference = orchestration_registry_reference
        self.template_variable_mapping = template_variable_mapping
