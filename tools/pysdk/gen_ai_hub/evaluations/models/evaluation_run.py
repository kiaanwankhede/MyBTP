"""A started evaluation and its results."""
import time

from gen_ai_hub.evaluations.constants import CHILD_OF, DEFAULT_SECRET, ENDED
from gen_ai_hub.evaluations.helpers.logging import get_logger

log = get_logger(__name__)
POLL_SECONDS = 5


class Results:
    """The results of one evaluation as pandas DataFrames."""

    def __init__(self, tables):
        self._tables = tables

    def aggregations(self):
        """One row per metric and statistic: mean, median, stddev, p90 and p95 of numbers and ratings, how often a rating was given, how
        often a check was true, and the latency and tokens of the whole run."""
        return self._tables["aggregation_result"].copy()

    def completions(self):
        """The answers: one row per row of the dataset. completion_result is the JSON of the orchestration service."""
        return self._tables["submission_result"].copy()

    def metrics(self):
        """The values behind the statistics: one row per answer and metric. metric_result is JSON, with the explanation of a judge model."""
        return self._tables["evaluation_result"].copy()

    def __repr__(self):
        """One block per run: its name and its statistics."""
        blocks = [f"{name}\n{rows.drop(columns='run_name').to_string(index=False)}" for name, rows in self.aggregations().groupby("run_name", sort=False)]
        return "\n\n".join(blocks)

    def _repr_html_(self):
        return self.aggregations().to_html(index=False)


class EvaluationRun:
    """An evaluation in SAP AI Core. client.evaluate() returns one for each configuration.

    id is the ID of the execution, status what it was when it was asked for the last time."""

    def __init__(self, client, id, configuration_id=None, status="UNKNOWN"):
        self._client = client
        self.id = id
        self.configuration_id = configuration_id
        self.status = status
        self._tables = None

    def __repr__(self):
        return f"EvaluationRun(id={self.id!r}, status={self.status!r})"

    def _execution(self):
        execution = self._client.ai_core_client.execution.get(self.id, resource_group=self._client.resource_group)
        self.status = execution.status.value
        return execution

    def get_current_status(self) -> str:
        """Asks SAP AI Core: PENDING, RUNNING, COMPLETED, DEAD (failed) or STOPPED."""
        self._execution()
        return self.status

    def wait_for_completion(self, timeout: float = 3600) -> str:
        """Waits until the job has ended and returns its status. timeout: seconds, then a TimeoutError."""
        end = time.monotonic() + timeout
        while self.get_current_status() not in ENDED:
            if time.monotonic() > end:
                raise TimeoutError(f"The evaluation {self.id} is still {self.status} after {timeout} seconds.")
            log.info("Evaluation %s is %s", self.id, self.status)
            time.sleep(POLL_SECONDS)
        if self.status == "COMPLETED":
            log.info("Evaluation %s is COMPLETED", self.id)
        else:
            log.warning("Evaluation %s is %s. get_debug_info() and get_debug_logs() show the reason.", self.id, self.status)
        return self.status

    def get_debug_info(self) -> dict:
        """What SAP AI Core knows about the job: status with its message, configuration, times and output artifacts."""
        return {k: v for k, v in self._execution().to_dict().items() if v not in (None, "", [])}

    def get_debug_logs(self) -> list:
        """The log of the job: [{"timestamp": …, "msg": …}]"""
        lines = self._client.ai_core_client.execution.query_logs(self.id, resource_group=self._client.resource_group).data
        return [line.to_dict() for line in lines]

    def results(self) -> Results:
        """The results of a completed evaluation."""
        if self._tables is None:
            if self.get_current_status() != "COMPLETED":
                raise RuntimeError(f"The evaluation {self.id} is {self.status}. Its results are there when it is COMPLETED: call wait_for_completion() first.")
            self.load_results_tables()
        return Results(self._tables)

    def load_results_tables(self) -> dict:
        """Reads the SQLite file that the job wrote to the object store, and the statistics from the tracking service of SAP AI Core.
        Returns {name of the table: DataFrame}."""
        import pandas as pd
        files, prefix = self._client._files(DEFAULT_SECRET)
        keys = files.find("/".join(x for x in (prefix, self.id) if x) + "/", "results.db")
        if not keys:
            raise FileNotFoundError(f"No results.db of the evaluation {self.id} in the bucket {files.bucket}")
        tables = {name: pd.DataFrame(rows) for name, rows in files.get_sqlitedb_tables_data_from_s3(keys[0]).items()}
        tables["aggregation_result"] = pd.DataFrame(self._statistics(), columns=["run_name", "metric_name", "statistic", "value"])
        self.set_cached_results_data(tables)
        return tables

    def set_cached_results_data(self, tables):
        self._tables = tables

    def _statistics(self):
        """(run, metric, statistic, value): the statistics of a metric stay together, the numbers of the whole run come last."""
        runs = self._client.ai_core_client.metrics.query(tag_filters=f"{CHILD_OF}={self.id}", resource_group=self._client.resource_group).resources
        rows = []
        for run in runs:
            run, found = run.to_dict(), {}
            name = next((t["value"] for t in run["tags"] if t["name"].endswith("/run-name")), run["executionId"])
            for m in run["metrics"]:
                metric, _, statistic = m["name"].partition("/")
                found.setdefault(metric if statistic else "", []).append((statistic or metric, self._value(m)))
            for metric in sorted(found, key=lambda x: x == ""):
                rows += [(name, metric, statistic, value) for statistic, value in found[metric]]
        return rows

    @staticmethod
    def _value(metric):
        """The value of a statistic. The mode of ratings is the most frequent rating, which the service puts into a label."""
        rating = next((x["value"] for x in metric.get("labels") or [] if x["name"].endswith("/mode_category")), None)
        if rating is None:
            return metric["value"]
        try:
            return float(rating)
        except ValueError:
            return rating
