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


class AICoreV2Client(AIAPIV2Client):
    def __init__(self, base_url, auth_url=None, client_id=None, client_secret=None, resource_group=None, **kw):
        super().__init__(base_url, auth_url, client_id, client_secret, resource_group=resource_group, **kw)
        self.resource_groups = ResourceGroupsClient(self.rest_client)
        self.repositories = RepositoriesClient(self.rest_client)
        self.object_store_secrets = ObjectStoreSecretsClient(self.rest_client)
        self.secrets = SecretsClient(self.rest_client)

    @classmethod
    def from_env(cls, profile_name=None, **kwargs):
        c = _config.resolve(profile_name, **kwargs)
        return cls(c["base_url"], c["auth_url"], c["client_id"], c["client_secret"], resource_group=c["resource_group"])
