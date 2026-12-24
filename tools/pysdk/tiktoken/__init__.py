"""tiktoken (practice build): token counts close to cl100k_base for English text (about 4 characters a token)."""
import re

__version__ = "0.14.0"


class Encoding:
    def __init__(self, name):
        self.name = name
        self._vocab = {}
        self._rev = {}

    def _pieces(self, text):
        out = []
        for p in re.findall(r" ?[A-Za-z]+| ?\d{1,3}| ?[^\sA-Za-z\d]+|\s+", text):
            while len(p) > 6:
                out.append(p[:4])
                p = p[4:]
            out.append(p)
        return out

    def encode(self, text, **kw):
        ids = []
        for p in self._pieces(text):
            if p not in self._vocab:
                self._vocab[p] = 100000 + len(self._vocab)
                self._rev[self._vocab[p]] = p
            ids.append(self._vocab[p])
        return ids

    def decode(self, ids):
        return "".join(self._rev.get(i, "") for i in ids)


def get_encoding(name):
    return Encoding(name)


def encoding_for_model(model):
    return Encoding("o200k_base" if "4o" in model or "gpt-5" in model else "cl100k_base")
