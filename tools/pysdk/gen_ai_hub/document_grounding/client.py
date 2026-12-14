"""Clients of the document grounding service: pipelines, vector collections and documents, retrieval."""
import json

from _mybtp import Obj
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client

BASE = "/v2/lm/document-grounding"


class GroundingAPIError(Exception):
    pass


class _Base:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.url = self.proxy_client.ai_core_client.base_url.rsplit("/v2", 1)[0] + BASE

    def _call(self, method, path, body=None):
        st, js = self.proxy_client.request(method, self.url + path, body)
        if st >= 400:
            raise GroundingAPIError(f"{st}: {(js.get('error') or {}).get('message') if isinstance(js.get('error'), dict) else json.dumps(js)}")
        return Obj(js) if isinstance(js, dict) else js


class PipelineAPIClient(_Base):
    def create_pipeline(self, request):
        return self._call("POST", "/pipelines", request.to_dict() if hasattr(request, "to_dict") else request)

    def get_pipelines(self):
        return self._call("GET", "/pipelines")

    def get_pipeline_by_id(self, pipeline_id):
        return self._call("GET", f"/pipelines/{pipeline_id}")

    def get_pipeline_status(self, pipeline_id):
        return self._call("GET", f"/pipelines/{pipeline_id}/status")

    def delete_pipeline_by_id(self, pipeline_id):
        return self._call("DELETE", f"/pipelines/{pipeline_id}")


class VectorAPIClient(_Base):
    def create_collection(self, title, embedding_model="text-embedding-3-small", metadata=None):
        return self._call("POST", "/vector/collections", {"title": title, "embeddingConfig": {"modelName": embedding_model}, "metadata": metadata or []})

    def get_collections(self):
        return self._call("GET", "/vector/collections")

    def create_documents(self, collection_id, documents):
        return self._call("POST", f"/vector/collections/{collection_id}/documents", {"documents": documents})

    def search(self, query, collection_ids, max_chunk_count=5):
        return self._call("POST", "/vector/search", {"query": query, "filters": [{"id": "f1", "collectionIds": collection_ids, "configuration": {"maxChunkCount": max_chunk_count}, "collectionMetadata": [], "documentMetadata": [], "chunkMetadata": []}]})

    def delete_collection(self, collection_id):
        return self._call("DELETE", f"/vector/collections/{collection_id}")


class RetrievalAPIClient(_Base):
    def get_data_repositories(self):
        return self._call("GET", "/retrieval/dataRepositories")

    def search(self, query, data_repositories=None, max_chunk_count=5, data_repository_type="vector"):
        return self._call("POST", "/retrieval/search", {"query": query, "filters": [{"id": "f1", "searchConfiguration": {"maxChunkCount": max_chunk_count}, "dataRepositories": data_repositories or ["*"], "dataRepositoryType": data_repository_type}]})
