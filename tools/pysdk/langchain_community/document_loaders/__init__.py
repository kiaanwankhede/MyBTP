import csv
import os

from langchain_core.documents import Document


class TextLoader:
    def __init__(self, file_path, encoding=None, autodetect_encoding=False):
        self.file_path, self.encoding = str(file_path), encoding or "utf-8"

    def load(self):
        if not os.path.isfile(self.file_path):
            raise RuntimeError(f"Error loading {self.file_path}")
        return [Document(open(self.file_path, encoding=self.encoding).read(), {"source": self.file_path})]

    def lazy_load(self):
        yield from self.load()


class CSVLoader:
    def __init__(self, file_path, source_column=None, encoding=None, csv_args=None, **kw):
        self.file_path, self.source_column, self.encoding, self.csv_args = str(file_path), source_column, encoding or "utf-8", csv_args or {}

    def load(self):
        docs = []
        with open(self.file_path, encoding=self.encoding, newline="") as f:
            for i, row in enumerate(csv.DictReader(f, **self.csv_args)):
                text = "\n".join(f"{k.strip()}: {(v or '').strip()}" for k, v in row.items() if k)
                docs.append(Document(text, {"source": row.get(self.source_column) if self.source_column else self.file_path, "row": i}))
        return docs


class DirectoryLoader:
    def __init__(self, path, glob="**/*.txt", loader_cls=TextLoader, **kw):
        self.path, self.glob, self.loader_cls = path, glob, loader_cls

    def load(self):
        import pathlib
        docs = []
        for p in sorted(pathlib.Path(self.path).glob(self.glob)):
            if p.is_file():
                docs += self.loader_cls(str(p)).load()
        return docs
