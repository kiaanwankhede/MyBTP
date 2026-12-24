from ..models.pipeline import (Document, DocumentsStatusResponse, GetPipelineExecutionsResponse, GetPipelinesResponse, GetPipelineStatusResponse,
                               PipelineExecution, PipelineIdResponse, SearchPipelinesResponse, pipeline_of)
from .base import GroundingClient


class PipelineAPIClient(GroundingClient):
    def create_pipeline(self, pipeline_request):
        return PipelineIdResponse(**self._send("POST", "/pipelines", pipeline_request))

    def get_pipelines(self, top=None, skip=None, count=None):
        return GetPipelinesResponse(**self._page("/pipelines", top, skip, count))

    def get_pipeline_by_id(self, pipeline_id):
        return pipeline_of(self._send("GET", f"/pipelines/{pipeline_id}"))

    def delete_pipeline_by_id(self, pipeline_id):
        """Deletes the pipeline and its data repository."""
        self._send("DELETE", f"/pipelines/{pipeline_id}")

    def search_pipelines(self, search_request, top=None, skip=None, count=None):
        """The IDs of the pipelines whose data repository has this metadata."""
        return SearchPipelinesResponse(**self._send("POST", "/pipelines/search", search_request, params={"$top": top, "$skip": skip, "$count": count}))

    def get_pipeline_status(self, pipeline_id):
        return GetPipelineStatusResponse(**self._send("GET", f"/pipelines/{pipeline_id}/status"))

    def trigger_pipeline(self, trigger_request):
        """Starts a run now. It goes on in the background: ask get_pipeline_status."""
        self._send("POST", "/pipelines/trigger", trigger_request)

    def get_pipeline_executions(self, pipeline_id, top=None, skip=None, count=None):
        return GetPipelineExecutionsResponse(**self._page(f"/pipelines/{pipeline_id}/executions", top, skip, count))

    def get_pipeline_execution_by_id(self, pipeline_id, execution_id):
        return PipelineExecution(**self._send("GET", f"/pipelines/{pipeline_id}/executions/{execution_id}"))

    def get_execution_documents(self, pipeline_id, execution_id, top=None, skip=None, count=None):
        """The documents of one run and what happened to each."""
        return DocumentsStatusResponse(**self._page(f"/pipelines/{pipeline_id}/executions/{execution_id}/documents", top, skip, count))

    def get_execution_document_by_id(self, pipeline_id, execution_id, document_id):
        return Document(**self._send("GET", f"/pipelines/{pipeline_id}/executions/{execution_id}/documents/{document_id}"))

    def get_pipeline_documents(self, pipeline_id, top=None, skip=None, count=None):
        return DocumentsStatusResponse(**self._page(f"/pipelines/{pipeline_id}/documents", top, skip, count))

    def get_pipeline_document_by_id(self, pipeline_id, document_id):
        return Document(**self._send("GET", f"/pipelines/{pipeline_id}/documents/{document_id}"))
