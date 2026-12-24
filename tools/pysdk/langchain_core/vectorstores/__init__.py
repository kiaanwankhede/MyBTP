"""Vector stores: texts with their vectors, and the search for the most similar ones."""
import math
import uuid

from ..documents import Document
from ..retrievers import BaseRetriever


class VectorStoreRetriever(BaseRetriever):
    """search_type: similarity, mmr (similar, but not all the same) or similarity_score_threshold. search_kwargs: k, filter, fetch_k,
    lambda_mult, score_threshold."""
    TYPES = ("similarity", "similarity_score_threshold", "mmr")

    def __init__(self, vectorstore, search_type="similarity", search_kwargs=None, **kw):
        search_kwargs = dict(search_kwargs or {})
        if search_type not in self.TYPES:
            raise ValueError(f"search_type of {search_type} not allowed. Valid values are: {self.TYPES}")
        if search_type == "similarity_score_threshold" and not isinstance(search_kwargs.get("score_threshold"), (int, float)):
            raise ValueError("`score_threshold` is not specified with a float value(0~1) in `search_kwargs`.")
        super().__init__(vectorstore=vectorstore, search_type=search_type, search_kwargs=search_kwargs)

    def _get_relevant_documents(self, query, **kw):
        how = {**self.search_kwargs, **kw}
        if self.search_type == "mmr":
            return self.vectorstore.max_marginal_relevance_search(query, **how)
        if self.search_type == "similarity":
            return self.vectorstore.similarity_search(query, **how)
        return [d for d, _ in self.vectorstore.similarity_search_with_relevance_scores(query, **how)]

    def add_documents(self, documents, **kw):
        return self.vectorstore.add_documents(documents, **kw)

    def __repr__(self):
        return f"VectorStoreRetriever(vectorstore={self.vectorstore!r}, search_kwargs={self.search_kwargs!r})"


def cosine(a, b):
    long = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return sum(x * y for x, y in zip(a, b)) / (long or 1)


def maximal_marginal_relevance(query_embedding, embedding_list, lambda_mult=0.5, k=4):
    """The places of k vectors that are near to the query and not too near to each other. lambda_mult: 1 = only near to the query."""
    near, chosen = [cosine(query_embedding, v) for v in embedding_list], []
    while len(chosen) < min(k, len(embedding_list)):
        def worth(i):
            return lambda_mult * near[i] - (1 - lambda_mult) * max((cosine(embedding_list[i], embedding_list[j]) for j in chosen), default=0)
        chosen.append(max((i for i in range(len(embedding_list)) if i not in chosen), key=worth))
    return chosen


class VectorStore:
    """A subclass has add_texts and similarity_search_with_score."""
    embedding = None

    embeddings = property(lambda self: self.embedding)

    def as_retriever(self, search_type="similarity", search_kwargs=None, **kw):
        return VectorStoreRetriever(self, search_type, search_kwargs)

    def add_documents(self, documents, **kw):
        return self.add_texts([d.page_content for d in documents], [d.metadata for d in documents], **kw)

    @classmethod
    def from_documents(cls, documents, embedding, **kw):
        return cls.from_texts([d.page_content for d in documents], embedding, [d.metadata for d in documents], **kw)

    @classmethod
    def from_texts(cls, texts, embedding, metadatas=None, **kw):
        vs = cls(embedding=embedding, **kw)
        vs.add_texts(texts, metadatas)
        return vs

    def similarity_search(self, query, k=4, filter=None, **kw):
        return [d for d, _ in self.similarity_search_with_score(query, k=k, filter=filter)]

    def similarity_search_with_relevance_scores(self, query, k=4, score_threshold=None, **kw):
        found = self.similarity_search_with_score(query, k=k, **kw)
        return [(d, s) for d, s in found if score_threshold is None or s >= score_threshold]

    def _candidates(self, embedding, k, filter=None):
        """The k most similar documents with their vectors: [(document, vector)]"""
        raise NotImplementedError

    def max_marginal_relevance_search_by_vector(self, embedding, k=4, fetch_k=20, lambda_mult=0.5, filter=None, **kw):
        found = self._candidates(embedding, fetch_k, filter)
        return [found[i][0] for i in maximal_marginal_relevance(embedding, [v for _, v in found], lambda_mult, k)]

    def max_marginal_relevance_search(self, query, k=4, fetch_k=20, lambda_mult=0.5, filter=None, **kw):
        return self.max_marginal_relevance_search_by_vector(self.embedding.embed_query(query), k, fetch_k, lambda_mult, filter)

    async def aadd_documents(self, documents, **kw):
        return self.add_documents(documents, **kw)

    async def aadd_texts(self, texts, metadatas=None, **kw):
        return self.add_texts(texts, metadatas, **kw)

    async def asimilarity_search(self, query, k=4, **kw):
        return self.similarity_search(query, k=k, **kw)

    async def asimilarity_search_with_score(self, query, k=4, **kw):
        return self.similarity_search_with_score(query, k=k, **kw)


class InMemoryVectorStore(VectorStore):
    """The vectors stay in memory. filter: a function of a document, or a dictionary of metadata."""

    def __init__(self, embedding, **kw):
        self.embedding, self.store = embedding, {}

    def add_texts(self, texts, metadatas=None, ids=None, **kw):
        texts, out = list(texts), []
        for i, (text, vector) in enumerate(zip(texts, self.embedding.embed_documents(texts))):
            key = ids[i] if ids and ids[i] else str(uuid.uuid4())
            self.store[key] = {"id": key, "vector": vector, "text": text, "metadata": dict(metadatas[i] or {}) if metadatas else {}}
            out.append(key)
        return out

    def delete(self, ids=None, **kw):
        for key in ids or []:
            self.store.pop(key, None)

    def get_by_ids(self, ids):
        return [self._document(self.store[key]) for key in ids if key in self.store]

    @staticmethod
    def _document(row):
        return Document(row["text"], dict(row["metadata"]), id=row["id"])

    def _ranked(self, embedding, k, filter):
        rows = [(self._document(r), cosine(embedding, r["vector"]), r["vector"]) for r in self.store.values()]
        if filter:
            rows = [r for r in rows if (filter(r[0]) if callable(filter) else all(r[0].metadata.get(a) == b for a, b in filter.items()))]
        return sorted(rows, key=lambda r: -r[1])[:k]

    def _candidates(self, embedding, k, filter=None):
        return [(d, v) for d, _, v in self._ranked(embedding, k, filter)]

    def similarity_search_with_score_by_vector(self, embedding, k=4, filter=None, **kw):
        return [(d, score) for d, score, _ in self._ranked(embedding, k, filter)]

    def similarity_search_by_vector(self, embedding, k=4, filter=None, **kw):
        return [d for d, _ in self.similarity_search_with_score_by_vector(embedding, k, filter)]

    def similarity_search_with_score(self, query, k=4, filter=None, **kw):
        return self.similarity_search_with_score_by_vector(self.embedding.embed_query(query), k, filter)
