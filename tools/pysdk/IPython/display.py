import json as _json
import sys as _sys
from js import MYBTP_PY


class _Rich:
    mime = "text/plain"

    def __init__(self, data=None, **kw):
        self.data = data

    def _repr_mime_(self):
        return {self.mime: str(self.data), "text/plain": f"<IPython.core.display.{type(self).__name__} object>"}


class Markdown(_Rich):
    mime = "text/markdown"


class HTML(_Rich):
    mime = "text/html"


class JSON(_Rich):
    mime = "application/json"

    def _repr_mime_(self):
        return {"application/json": _json.dumps(self.data), "text/plain": "<IPython.core.display.JSON object>"}


class Image(_Rich):
    mime = "text/plain"


def display(*objs, **kw):
    _sys.stdout.flush()
    for o in objs:
        MYBTP_PY.display(_json.dumps(mime_of(o)))


def mime_of(o):
    if hasattr(o, "_repr_mime_"):
        return o._repr_mime_()
    d = {"text/plain": repr(o)}
    if hasattr(o, "_repr_html_"):
        try:
            h = o._repr_html_()
            if h:
                d["text/html"] = h
        except Exception:
            pass
    if hasattr(o, "_repr_markdown_"):
        d["text/markdown"] = o._repr_markdown_()
    return d


def clear_output(wait=False):
    _sys.stdout.flush()
    MYBTP_PY.clear_output(bool(wait))
