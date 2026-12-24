from .runnables import Runnable


class BaseRetriever(Runnable):
    """A search as a step of a chain: text in, documents out. A subclass has _get_relevant_documents(query)."""

    def __init__(self, **kw):
        self.__dict__.update(kw)

    def _get_relevant_documents(self, query, **kw):
        raise NotImplementedError

    def invoke(self, input, config=None, **kw):
        return self._get_relevant_documents(input, **kw)
