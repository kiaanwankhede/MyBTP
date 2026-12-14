import math
import uuid

from ..documents import Document
from ..runnables import Runnable


class VectorStoreRetriever(Runnable):
    def __init__(self, vectorstore, search_type="similarity", search_kwargs=None):
        self.vectorstore = vectorstore
        self.search_type = search_type
        self.search_kwargs = search_kwargs or {}

    def invoke(self, input, config=None, **kw):
        return self.vectorstore.similarity_search(input, **self.search_kwargs)

    get_relevant_documents = invoke


class VectorStore:
    def as_retriever(self, search_type="similarity", search_kwargs=None, **kw):
        return VectorStoreRetriever(self, search_type, search_kwargs)

    def add_documents(self, documents, **kw):
        return self.add_texts([d.page_content for d in documents], [d.metadata for d in documents])

    @classmethod
    def from_documents(cls, documents, embedding, **kw):
        vs = cls(embedding=embedding, **kw)
        vs.add_documents(documents)
        return vs

    @classmethod
    def from_texts(cls, texts, embedding, metadatas=None, **kw):
        vs = cls(embedding=embedding, **kw)
        vs.add_texts(texts, metadatas)
        return vs

    def similarity_search(self, query, k=4, filter=None, **kw):
        return [d for d, _ in self.similarity_search_with_score(query, k=k, filter=filter)]


def _cos(a, b):
    s = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1
    nb = math.sqrt(sum(y * y for y in b)) or 1
    return s / (na * nb)


class InMemoryVectorStore(VectorStore):
    def __init__(self, embedding, **kw):
        self.embedding = embedding
        self.store = {}

    def add_texts(self, texts, metadatas=None, ids=None, **kw):
        texts = list(texts)
        vecs = self.embedding.embed_documents(texts)
        out = []
        for i, t in enumerate(texts):
            id_ = (ids or [None] * len(texts))[i] or str(uuid.uuid4())
            self.store[id_] = (t, (metadatas or [{}] * len(texts))[i] or {}, vecs[i])
            out.append(id_)
        return out

    def similarity_search_with_score(self, query, k=4, filter=None, **kw):
        q = self.embedding.embed_query(query)
        rows = []
        for id_, (t, m, v) in self.store.items():
            if filter and any(m.get(a) != b for a, b in filter.items()):
                continue
            rows.append((Document(t, m, id=id_), _cos(q, v)))
        return sorted(rows, key=lambda r: -r[1])[:k]
