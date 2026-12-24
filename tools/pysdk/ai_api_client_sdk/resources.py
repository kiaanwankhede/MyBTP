"""Resource clients of the AI API (scenario, executable, configuration, deployment, execution, artifact)."""
from _mybtp import Obj
from .models.status import Status, StatusFromStr
from .models.target_status import TargetStatus


def _b(x):
    return x.to_dict() if hasattr(x, "to_dict") else x


def _v(x):
    """The text of an enum value such as Status.RUNNING or Artifact.Kind.DATASET."""
    return x.value if hasattr(x, "value") else x


def _part(top=None, skip=None, search=None, **more):
    """The query options of a list: filters, and which part of it."""
    return {**more, "$search": search, "$top": top, "$skip": skip}


class Resource(Obj):
    pass


class QueryResponse:
    def __init__(self, js, cls=Resource):
        self.count = js.get("count", len(js.get("resources", [])))
        self.resources = [cls(r) for r in js.get("resources", [])]

    def __repr__(self):
        return f"{type(self).__name__}(count={self.count}, resources={self.resources!r})"


class Deployment(Resource):
    def __init__(self, d=None, **kw):
        super().__init__(d, **kw)
        self.status = StatusFromStr.of(self._raw.get("status", "UNKNOWN"))
        self.target_status = StatusFromStr.of(self._raw.get("targetStatus", "RUNNING"))
        self.deployment_url = self._raw.get("deploymentUrl", "")
        self.status_details = self._raw.get("statusDetails")
        self.configuration_id = self._raw.get("configurationId")


class Execution(Resource):
    def __init__(self, d=None, **kw):
        super().__init__(d, **kw)
        self.status = StatusFromStr.of(self._raw.get("status", "UNKNOWN"))
        self.status_details = self._raw.get("statusDetails")
        self.status_message = self._raw.get("statusMessage")


class LogResult(Resource):
    pass


class LogResults(list):
    """The log lines (data.result); iterating over data gives the lines too."""
    @property
    def result(self):
        return list(self)


class LogResponse:
    def __init__(self, js):
        res = ((js or {}).get("data") or {}).get("result") or []
        self.data = LogResults(LogResult(x) for x in res)

    def __repr__(self):
        return f"LogResponse(data={len(self.data)} lines)"


class _Client:
    def __init__(self, rest):
        self.rest = rest


class ScenarioClient(_Client):
    def query(self, resource_group=None):
        return QueryResponse(self.rest.request("GET", "/lm/scenarios", resource_group=resource_group))

    def get(self, scenario_id, resource_group=None):
        for s in self.query(resource_group).resources:
            if s.id == scenario_id:
                return s
        from .exception import AIAPINotFoundException
        raise AIAPINotFoundException("Failed to get /lm/scenarios", f"Scenario {scenario_id} not found", 404)


class ExecutableClient(_Client):
    def query(self, scenario_id, resource_group=None):
        return QueryResponse(self.rest.request("GET", f"/lm/scenarios/{scenario_id}/executables", resource_group=resource_group))

    def get(self, scenario_id, executable_id, resource_group=None):
        for e in self.query(scenario_id, resource_group).resources:
            if e.id == executable_id:
                return e
        from .exception import AIAPINotFoundException
        raise AIAPINotFoundException("Failed to get executable", f"Executable {executable_id} not found", 404)


class ModelVersion(Resource):
    """One version of a model: name, is_latest, deprecated, retirement_date, context_length, capabilities, input_types, cost ..."""


class Model(Resource):
    """A model of the generative AI hub: model, display_name, provider, executable_id, description, versions."""
    _nested = ModelVersion


class ModelClient(_Client):
    def query(self, scenario_id="foundation-models", resource_group=None):
        return QueryResponse(self.rest.request("GET", f"/lm/scenarios/{scenario_id}/models", resource_group=resource_group), Model)


class ConfigurationClient(_Client):
    def create(self, name, scenario_id, executable_id, parameter_bindings=None, input_artifact_bindings=None, resource_group=None):
        body = {"name": name, "scenarioId": scenario_id, "executableId": executable_id,
                "parameterBindings": [_b(p) for p in (parameter_bindings or [])],
                "inputArtifactBindings": [_b(p) for p in (input_artifact_bindings or [])]}
        return Resource(self.rest.request("POST", "/lm/configurations", body, resource_group=resource_group))

    def query(self, scenario_id=None, executable_ids=None, search=None, top=None, skip=None, resource_group=None, **kw):
        params = _part(top, skip, search, scenarioId=scenario_id, executableIds=executable_ids)
        return QueryResponse(self.rest.request("GET", "/lm/configurations", params=params, resource_group=resource_group))

    def get(self, configuration_id, resource_group=None):
        return Resource(self.rest.request("GET", f"/lm/configurations/{configuration_id}", resource_group=resource_group))

    def count(self, resource_group=None, **kw):
        return self.query(resource_group=resource_group, **kw).count


class DeploymentClient(_Client):
    def create(self, configuration_id, ttl=None, resource_group=None):
        body = {"configurationId": configuration_id}
        if ttl:
            body["ttl"] = ttl
        js = self.rest.request("POST", "/lm/deployments", body, resource_group=resource_group)
        return Deployment(js)

    def get(self, deployment_id, resource_group=None):
        import _mybtp
        _mybtp.tick()
        return Deployment(self.rest.request("GET", f"/lm/deployments/{deployment_id}", resource_group=resource_group))

    def query(self, scenario_id=None, configuration_id=None, executable_ids=None, status=None, search=None, top=None, skip=None, resource_group=None, **kw):
        import _mybtp
        _mybtp.tick()
        params = _part(top, skip, search, scenarioId=scenario_id, configurationId=configuration_id, executableIds=executable_ids, status=_v(status))
        return QueryResponse(self.rest.request("GET", "/lm/deployments", params=params, resource_group=resource_group), Deployment)

    def count(self, resource_group=None, **kw):
        return self.query(resource_group=resource_group, **kw).count

    def modify(self, deployment_id, target_status=None, configuration_id=None, resource_group=None):
        body = {}
        if target_status is not None:
            body["targetStatus"] = str(_v(target_status))
        if configuration_id:
            body["configurationId"] = configuration_id
        return Resource(self.rest.request("PATCH", f"/lm/deployments/{deployment_id}", body, resource_group=resource_group))

    def delete(self, deployment_id, resource_group=None):
        return Resource(self.rest.request("DELETE", f"/lm/deployments/{deployment_id}", resource_group=resource_group))

    def query_logs(self, deployment_id, start=None, end=None, top=None, order=None, resource_group=None, **kw):
        js = self.rest.request("GET", f"/lm/deployments/{deployment_id}/logs", params={"$top": top, "start": start, "end": end, "order": order}, resource_group=resource_group)
        return LogResponse(js)


class ExecutionClient(_Client):
    def create(self, configuration_id, resource_group=None):
        return Execution(self.rest.request("POST", "/lm/executions", {"configurationId": configuration_id}, resource_group=resource_group))

    def get(self, execution_id, resource_group=None):
        return Execution(self.rest.request("GET", f"/lm/executions/{execution_id}", resource_group=resource_group))

    def query(self, scenario_id=None, configuration_id=None, executable_ids=None, status=None, search=None, top=None, skip=None, resource_group=None, **kw):
        params = _part(top, skip, search, scenarioId=scenario_id, configurationId=configuration_id, executableIds=executable_ids, status=_v(status))
        return QueryResponse(self.rest.request("GET", "/lm/executions", params=params, resource_group=resource_group), Execution)

    def count(self, resource_group=None, **kw):
        return self.query(resource_group=resource_group, **kw).count

    def query_logs(self, execution_id, start=None, end=None, top=None, order=None, resource_group=None, **kw):
        js = self.rest.request("GET", f"/lm/executions/{execution_id}/logs", params={"$top": top, "start": start, "end": end, "order": order}, resource_group=resource_group)
        return LogResponse(js)

    get_logs = query_logs  # the name in earlier notebooks

    def modify(self, execution_id, target_status=None, resource_group=None):
        body = {"targetStatus": _v(target_status) or "STOPPED"}
        return Resource(self.rest.request("PATCH", f"/lm/executions/{execution_id}", body, resource_group=resource_group))

    def delete(self, execution_id, resource_group=None):
        return Resource(self.rest.request("DELETE", f"/lm/executions/{execution_id}", resource_group=resource_group))


class ArtifactClient(_Client):
    def create(self, name, kind, url, scenario_id, description=None, labels=None, resource_group=None):
        body = {"name": name, "kind": _v(kind), "url": url, "scenarioId": scenario_id, "description": description or "",
                "labels": [_b(x) for x in (labels or [])]}
        return Resource(self.rest.request("POST", "/lm/artifacts", body, resource_group=resource_group))

    def get(self, artifact_id, resource_group=None):
        return Resource(self.rest.request("GET", f"/lm/artifacts/{artifact_id}", resource_group=resource_group))

    def query(self, scenario_id=None, kind=None, name=None, search=None, top=None, skip=None, resource_group=None, **kw):
        params = _part(top, skip, search, scenarioId=scenario_id, kind=_v(kind), name=name)
        return QueryResponse(self.rest.request("GET", "/lm/artifacts", params=params, resource_group=resource_group))

    def count(self, resource_group=None, **kw):
        return self.query(resource_group=resource_group, **kw).count


class MetricsClient(_Client):
    """What executions have measured (tracking): one resource per run, with metrics, tags and custom_info."""

    def query(self, execution_ids=None, tag_filters=None, filter=None, resource_group=None, **kw):
        """tag_filters: "name=value", several joined with " and ". filter: the older "executionId in ('id')"."""
        import re
        if filter and not execution_ids:
            execution_ids = re.findall(r"'([^']+)'", str(filter)) or re.findall(r"\beq\s+(\S+)", str(filter))
        return QueryResponse(self.rest.request("GET", "/lm/metrics", params={"executionIds": execution_ids, "tagFilters": tag_filters}, resource_group=resource_group))


class HealthzClient(_Client):
    def get(self):
        import _mybtp
        r = _mybtp.http("GET", self.rest.base_url.rsplit("/v2", 1)[0] + "/api/v1/healthz")
        return Resource({"status": "OK" if r["status"] == 200 else "NOT OK", "message": r.get("text", "")})
