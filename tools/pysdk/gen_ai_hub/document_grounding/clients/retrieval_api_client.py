from ..models.retrieval import DataRepositories, DataRepository, RetrievalSearchResults
from .base import GroundingClient


class RetrievalAPIClient(GroundingClient):
    def get_data_repositories(self, top=None, skip=None, count=None):
        """The repositories of the pipelines and the vector collections."""
        return DataRepositories(**self._page("/retrieval/dataRepositories", top, skip, count))

    def get_data_repository_by_id(self, repository_id):
        return DataRepository(**self._send("GET", f"/retrieval/dataRepositories/{repository_id}"))

    def search(self, search_input):
        return RetrievalSearchResults(**self._send("POST", "/retrieval/search", search_input))
