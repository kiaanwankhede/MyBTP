"""AICoreV2Client: AI API (scenarios, configurations, deployments, ...) and SAP AI Core admin APIs (resource groups,
Git repositories, applications, object store and Docker registry secrets)."""
from _mybtp import Obj
from ai_api_client_sdk.ai_api_v2_client import AIAPIV2Client
from ai_api_client_sdk.resources import QueryResponse, Resource, _Client, _b
from . import config as _config


class ResourceGroup(Resource):
    def __init__(self, d=None, **kw):
        super().__init__(d, **kw)
        self.resource_group_id = self._raw.get("resourceGroupId")
        self.status = self._raw.get("status")


class ResourceGroupsClient(_Client):
    def create(self, resource_group_id, labels=None):
        body = {"resourceGroupId": resource_group_id, "labels": [_b(x) for x in (labels or [])]}
        return ResourceGroup(self.rest.request("POST", "/admin/resourceGroups", body))

    def query(self, label_selector=None):
        return QueryResponse(self.rest.request("GET", "/admin/resourceGroups"), ResourceGroup)

    def get(self, resource_group_id):
        return ResourceGroup(self.rest.request("GET", f"/admin/resourceGroups/{resource_group_id}"))

    def modify(self, resource_group_id, labels=None):
        return Resource(self.rest.request("PATCH", f"/admin/resourceGroups/{resource_group_id}", {"labels": [_b(x) for x in (labels or [])]}))

    def delete(self, resource_group_id):
        return Resource(self.rest.request("DELETE", f"/admin/resourceGroups/{resource_group_id}"))


class RepositoriesClient(_Client):
    def create(self, name, url, username, password):
        return Resource(self.rest.request("POST", "/admin/repositories", {"name": name, "url": url, "username": username, "password": password}))

    def query(self):
        return QueryResponse(self.rest.request("GET", "/admin/repositories"))

    def get(self, repository_name):
        for r in self.query().resources:
            if r.name == repository_name:
                return r
        from ai_api_client_sdk.exception import AIAPINotFoundException
        raise AIAPINotFoundException("Failed to get /admin/repositories", f"Repository {repository_name} not found", 404)


class ObjectStoreSecretsClient(_Client):
    def create(self, name, type, bucket=None, endpoint=None, region=None, data=None, path_prefix=None, verifyssl=None, usehttps=None, resource_group=None):
        body = {"name": name, "type": type, "bucket": bucket, "endpoint": endpoint, "region": region, "data": data or {}, "pathPrefix": path_prefix}
        return Resource(self.rest.request("POST", "/admin/objectStoreSecrets", body, resource_group=resource_group))

    def query(self, resource_group=None):
        return QueryResponse(self.rest.request("GET", "/admin/objectStoreSecrets", resource_group=resource_group))


class SecretsClient(_Client):
    """Generic secrets (/v2/admin/secrets)."""

    def create(self, name, data, labels=None, resource_group=None):
        return Resource(self.rest.request("POST", "/admin/secrets", {"name": name, "data": data, "labels": [_b(x) for x in (labels or [])]}, resource_group=resource_group))

    def query(self, resource_group=None):
        return QueryResponse(self.rest.request("GET", "/admin/secrets", resource_group=resource_group))

    def delete(self, name, resource_group=None):
        return Resource(self.rest.request("DELETE", f"/admin/secrets/{name}", resource_group=resource_group))


class SyncStatus(Resource):
    def __init__(self, d=None, **kw):
        super().__init__(d, **kw)
        self.name = self._raw.get("name")
        self.kind = self._raw.get("kind")
        self.status = self._raw.get("status")
        self.message = self._raw.get("message")


class ApplicationStatus(Resource):
    def __init__(self, d=None, **kw):
        super().__init__(d, **kw)
        self.health_status = self._raw.get("healthStatus")
        self.sync_status = self._raw.get("syncStatus")
        self.message = self._raw.get("message")
        self.reconciled_at = self._raw.get("reconciledAt")
        self.source = self._raw.get("source")
        self.sync_finished_at = self._raw.get("syncFinishedAt")
        self.sync_started_at = self._raw.get("syncStartedAt")
        # the SDK's attribute name has the typo "ressources"
        self.sync_ressources_status = [SyncStatus(x) for x in self._raw.get("syncResourcesStatus", [])]
        self.sync_resources_status = self.sync_ressources_status


class ApplicationsClient(_Client):
    def create(self, repository_url, path, revision="HEAD", application_name=None, repository_name=None):
        body = {"repositoryUrl": repository_url, "path": path, "revision": revision}
        if application_name:
            body["applicationName"] = application_name
        if repository_name:
            body["repositoryName"] = repository_name
        return Resource(self.rest.request("POST", "/admin/applications", body))

    def query(self):
        return QueryResponse(self.rest.request("GET", "/admin/applications"))

    def get(self, application_name):
        return Resource(self.rest.request("GET", f"/admin/applications/{application_name}"))

    def get_status(self, application_name):
        import _mybtp
        _mybtp.tick()
        return ApplicationStatus(self.rest.request("GET", f"/admin/applications/{application_name}/status"))

    def refresh(self, application_name):
        return Resource(self.rest.request("POST", f"/admin/applications/{application_name}/refresh"))

    def delete(self, application_name):
        return Resource(self.rest.request("DELETE", f"/admin/applications/{application_name}"))


class DockerRegistrySecretsClient(_Client):
    def create(self, name, data):
        return Resource(self.rest.request("POST", "/admin/dockerRegistrySecrets", {"name": name, "data": data}))

    def query(self):
        return QueryResponse(self.rest.request("GET", "/admin/dockerRegistrySecrets"))

    def delete(self, name):
        return Resource(self.rest.request("DELETE", f"/admin/dockerRegistrySecrets/{name}"))


class AICoreV2Client(AIAPIV2Client):
    def __init__(self, base_url, auth_url=None, client_id=None, client_secret=None, resource_group=None, **kw):
        super().__init__(base_url, auth_url, client_id, client_secret, resource_group=resource_group, **kw)
        self.resource_groups = ResourceGroupsClient(self.rest_client)
        self.repositories = RepositoriesClient(self.rest_client)
        self.object_store_secrets = ObjectStoreSecretsClient(self.rest_client)
        self.secrets = SecretsClient(self.rest_client)
        self.applications = ApplicationsClient(self.rest_client)
        self.docker_registry_secrets = DockerRegistrySecretsClient(self.rest_client)

    @classmethod
    def from_env(cls, profile_name=None, **kwargs):
        c = _config.resolve(profile_name, **kwargs)
        return cls(c["base_url"], c["auth_url"], c["client_id"], c["client_secret"], resource_group=c["resource_group"])
