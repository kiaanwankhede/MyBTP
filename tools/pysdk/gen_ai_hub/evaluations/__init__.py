"""Evaluations: how good are the answers of a prompt, a model or an orchestration configuration, measured on a dataset?

    from gen_ai_hub.evaluations import EvaluationClient, EvaluationConfig, Dataset, MetricConfig, MetricRef

A job runs in SAP AI Core (scenario genai-evaluations). The client uploads the dataset, starts one job per EvaluationConfig and
reads the results from the object store."""
from .client import EvaluationClient
from .models import ArtifactSource, Dataset, EvaluationConfig, EvaluationRun, MetricConfig, MetricRef, Results

__all__ = ["ArtifactSource", "Dataset", "EvaluationClient", "EvaluationConfig", "EvaluationRun", "MetricConfig", "MetricRef", "Results"]
