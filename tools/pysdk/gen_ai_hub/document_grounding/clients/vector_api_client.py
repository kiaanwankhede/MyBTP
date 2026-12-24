from ..models.vector import (Collection, CollectionCreatedResponse, CollectionDeletedResponse, CollectionPendingResponse, CollectionsListResponse,
                             DocumentOutput, DocumentsListResponse, DocumentsResponse, VectorSearchResults)
from .base import GroundingClient


class VectorAPIClient(GroundingClient):
    def get_collections(self, top=None, skip=None, count=None):
        return CollectionsListResponse(**self._page("/vector/collections", top, skip, count))

    def create_collection(self, collection_request):
        """The answer names the location of the state. The ID of the new collection is in it, or in get_collections()."""
        _, headers = self._send("POST", "/vector/collections", collection_request, with_headers=True)
        return CollectionPendingResponse(Location=headers.get("location"))

    def get_collection_by_id(self, collection_id):
        return Collection(**self._send("GET", f"/vector/collections/{collection_id}"))

    def delete_collection(self, collection_id):
        _, headers = self._send("DELETE", f"/vector/collections/{collection_id}", with_headers=True)
        return CollectionPendingResponse(Location=headers.get("location"))

    def _state(self, collection_id, what, done):
        js = self._send("GET", f"/vector/collections/{collection_id}/{what}")
        return done(**js) if "collectionURL" in js else CollectionPendingResponse(**js)

    def get_collection_creation_status(self, collection_id):
        return self._state(collection_id, "creationStatus", CollectionCreatedResponse)

    def get_collection_deletion_status(self, collection_id):
        return self._state(collection_id, "deletionStatus", CollectionDeletedResponse)

    def get_documents(self, collection_id, top=None, skip=None, count=None):
        return DocumentsResponse(**self._page(f"/vector/collections/{collection_id}/documents", top, skip, count))

    def create_documents(self, collection_id, documents_request):
        """Adds documents. The service makes the embeddings of their chunks."""
        return DocumentsListResponse(**self._send("POST", f"/vector/collections/{collection_id}/documents", documents_request))

    def update_documents(self, collection_id, documents_request):
        """Replaces the chunks and the metadata of documents, found by their IDs."""
        return DocumentsListResponse(**self._send("PATCH", f"/vector/collections/{collection_id}/documents", documents_request))

    def get_document_by_id(self, collection_id, document_id):
        return DocumentOutput(**self._send("GET", f"/vector/collections/{collection_id}/documents/{document_id}"))

    def delete_document(self, collection_id, document_id):
        self._send("DELETE", f"/vector/collections/{collection_id}/documents/{document_id}")

    def search(self, search_request):
        return VectorSearchResults(**self._send("POST", "/vector/search", search_request))
