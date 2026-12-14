"""langchain-text-splitters 1.2.0 (practice build): CharacterTextSplitter, RecursiveCharacterTextSplitter."""
from langchain_core.documents import Document

__version__ = "1.2.0"


class TextSplitter:
    def __init__(self, chunk_size=4000, chunk_overlap=200, length_function=len, **kw):
        if chunk_overlap > chunk_size:
            raise ValueError(f"Got a larger chunk overlap ({chunk_overlap}) than chunk size ({chunk_size}), should be smaller.")
        self.chunk_size, self.chunk_overlap, self.length_function = chunk_size, chunk_overlap, length_function

    def _merge(self, splits, sep):
        out, cur, total = [], [], 0
        for s in splits:
            n = self.length_function(s)
            if total + n + (len(sep) if cur else 0) > self.chunk_size and cur:
                out.append(sep.join(cur).strip())
                while cur and (total > self.chunk_overlap or total + n + len(sep) > self.chunk_size):
                    total -= self.length_function(cur[0]) + (len(sep) if len(cur) > 1 else 0)
                    cur.pop(0)
            cur.append(s)
            total += n + (len(sep) if len(cur) > 1 else 0)
        if cur:
            out.append(sep.join(cur).strip())
        return [x for x in out if x]

    def create_documents(self, texts, metadatas=None):
        docs = []
        for i, t in enumerate(texts):
            for c in self.split_text(t):
                docs.append(Document(c, dict((metadatas or [{}] * len(texts))[i] or {})))
        return docs

    def split_documents(self, documents):
        return self.create_documents([d.page_content for d in documents], [d.metadata for d in documents])

    def transform_documents(self, documents, **kw):
        return self.split_documents(documents)


class CharacterTextSplitter(TextSplitter):
    def __init__(self, separator="\n\n", is_separator_regex=False, **kw):
        super().__init__(**kw)
        self.separator = separator

    def split_text(self, text):
        splits = text.split(self.separator) if self.separator else list(text)
        return self._merge([s for s in splits if s], self.separator)


class RecursiveCharacterTextSplitter(TextSplitter):
    def __init__(self, separators=None, keep_separator=True, **kw):
        super().__init__(**kw)
        self.separators = separators or ["\n\n", "\n", " ", ""]

    def _split(self, text, seps):
        sep = seps[-1]
        rest = []
        for i, s in enumerate(seps):
            if s == "" or s in text:
                sep, rest = s, seps[i + 1:]
                break
        parts = text.split(sep) if sep else list(text)
        out, good = [], []
        for p in parts:
            if self.length_function(p) < self.chunk_size:
                good.append(p)
            else:
                if good:
                    out += self._merge(good, sep)
                    good = []
                out += self._split(p, rest) if rest else [p]
        if good:
            out += self._merge(good, sep)
        return out

    def split_text(self, text):
        return [x for x in self._split(text, self.separators) if x.strip()]

    @classmethod
    def from_tiktoken_encoder(cls, chunk_size=4000, chunk_overlap=200, **kw):
        return cls(chunk_size=chunk_size * 4, chunk_overlap=chunk_overlap * 4, **kw)


TokenTextSplitter = RecursiveCharacterTextSplitter
