"""langchain-hana 1.2.0 (practice build): HanaDB, the LangChain vector store on the SAP HANA Cloud vector engine.
Table layout as in the real package: VEC_TEXT (NCLOB), VEC_META (NCLOB, JSON), VEC_VECTOR (REAL_VECTOR)."""
import json
from enum import Enum

from langchain_core.documents import Document
from langchain_core.vectorstores import VectorStore

__version__ = "1.2.0"


class DistanceStrategy(Enum):
    COSINE = "COSINE"
    EUCLIDEAN_DISTANCE = "EUCLIDEAN_DISTANCE"
    MAX_INNER_PRODUCT = "MAX_INNER_PRODUCT"


def _q(n):
    return '"' + n.replace('"', '""') + '"'


class HanaDB(VectorStore):
    def __init__(self, connection, embedding, distance_strategy=DistanceStrategy.COSINE, table_name="EMBEDDINGS",
                 content_column="VEC_TEXT", metadata_column="VEC_META", vector_column="VEC_VECTOR",
                 vector_column_length=-1, vector_column_type="REAL_VECTOR", specific_metadata_columns=None, **kw):
        self.connection, self.embedding, self.distance_strategy = connection, embedding, distance_strategy
        self.table_name, self.content_column, self.metadata_column, self.vector_column = table_name, content_column, metadata_column, vector_column
        cur = connection.cursor()
        try:
            cur.execute(f"SELECT COUNT(*) FROM {_q(table_name)}")
        except Exception:
            length = f"({vector_column_length})" if vector_column_length and vector_column_length > 0 else ""
            cur.execute(f"CREATE TABLE {_q(table_name)} ({_q(content_column)} NCLOB, {_q(metadata_column)} NCLOB, {_q(vector_column)} {vector_column_type}{length})")

    def add_texts(self, texts, metadatas=None, embeddings=None, **kw):
        texts = list(texts)
        vecs = embeddings or self.embedding.embed_documents(texts)
        cur = self.connection.cursor()
        for i, t in enumerate(texts):
            meta = (metadatas or [{}] * len(texts))[i] or {}
            cur.execute(f"INSERT INTO {_q(self.table_name)} ({_q(self.content_column)}, {_q(self.metadata_column)}, {_q(self.vector_column)}) "
                        f"VALUES (?, ?, TO_REAL_VECTOR(?))", (t, json.dumps(meta), "[" + ",".join(str(x) for x in vecs[i]) + "]"))
        return []

    def similarity_search_with_score(self, query, k=4, filter=None, **kw):
        return self.similarity_search_with_score_by_vector(self.embedding.embed_query(query), k, filter)

    def similarity_search_with_score_by_vector(self, embedding, k=4, filter=None):
        fn, order = ("L2DISTANCE", "ASC") if self.distance_strategy == DistanceStrategy.EUCLIDEAN_DISTANCE else ("COSINE_SIMILARITY", "DESC")
        top = "" if filter else f"TOP {int(k)} "
        cur = self.connection.cursor()
        cur.execute(f"SELECT {top}{_q(self.content_column)}, {_q(self.metadata_column)}, {fn}({_q(self.vector_column)}, TO_REAL_VECTOR(?)) AS CS "
                    f"FROM {_q(self.table_name)} ORDER BY CS {order}", ("[" + ",".join(str(x) for x in embedding) + "]",))
        out = []
        for text, meta, score in cur.fetchall():
            m = json.loads(meta) if meta else {}
            if filter and any(m.get(a) != b for a, b in filter.items()):
                continue
            out.append((Document(text, m), score))
        return out[:k]

    def similarity_search_by_vector(self, embedding, k=4, filter=None, **kw):
        return [d for d, _ in self.similarity_search_with_score_by_vector(embedding, k, filter)]

    def _candidates(self, embedding, k, filter=None):
        found, cur, out = self.similarity_search_by_vector(embedding, k, filter), self.connection.cursor(), []
        for d in found:
            cur.execute(f"SELECT TO_NVARCHAR({_q(self.vector_column)}) FROM {_q(self.table_name)} WHERE TO_NVARCHAR({_q(self.content_column)}) = ?", (d.page_content,))
            out.append((d, json.loads(cur.fetchone()[0])))
        return out

    def delete(self, ids=None, filter=None, **kw):
        if ids:
            raise ValueError("Deletion via ids is not supported")
        if filter is None:
            raise ValueError("Parameter 'filter' is required when calling 'delete'")
        cur = self.connection.cursor()
        if not filter:
            cur.execute(f"DELETE FROM {_q(self.table_name)}")
            return True
        cur.execute(f"SELECT {_q(self.content_column)}, {_q(self.metadata_column)} FROM {_q(self.table_name)}")
        for text, meta in cur.fetchall():
            m = json.loads(meta) if meta else {}
            if all(m.get(a) == b for a, b in filter.items()):
                cur.execute(f"DELETE FROM {_q(self.table_name)} WHERE {_q(self.metadata_column)} = ?", (meta,))
        return True

    @classmethod
    def from_texts(cls, texts, embedding, metadatas=None, connection=None, **kw):
        vs = cls(connection=connection, embedding=embedding, **kw)
        vs.add_texts(texts, metadatas)
        return vs

    @classmethod
    def from_documents(cls, documents, embedding, connection=None, **kw):
        return cls.from_texts([d.page_content for d in documents], embedding, [d.metadata for d in documents], connection=connection, **kw)
