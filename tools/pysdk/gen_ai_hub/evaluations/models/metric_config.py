from .show import Shown


class MetricRef(Shown):
    """Which metric: the ID of a system metric or of a custom one.

    client.get_system_supported_metrics() lists the system metrics with their IDs. A metric can also be named by its name, for a custom
    metric together with its scenario and version."""

    def __init__(self, id: str | None = None, name: str | None = None, scenario: str | None = None, version: str | None = None):
        self.id, self.name, self.scenario, self.version = id, name, scenario, version


class MetricConfig(Shown):
    """One metric of an evaluation.

    Parameters
    ----------
    reference : MetricRef
        Which metric.
    variable_mapping : dict[str, str], optional
        {"variable of the metric": "column of the dataset"}, for example {"reference": "expected_answer"}. Only needed when the names differ."""

    def __init__(self, reference: MetricRef, variable_mapping: dict[str, str] | None = None):
        self.reference, self.variable_mapping = reference, variable_mapping
