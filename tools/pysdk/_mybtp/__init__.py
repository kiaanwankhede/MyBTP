"""MyBTP bridge. The simulated SDKs in this practice kernel reach SAP AI Core, SAP HANA Cloud and the practice
embeddings through these few calls into the MyBTP page (window.MYBTP_PY)."""
import json
from js import MYBTP_PY


def http(method, url, headers=None, body=None, via="python"):
    """One HTTP call. Returns a dict: status (0 = host not found), headers, text, error."""
    req = {"method": method.upper(), "url": url, "headers": dict(headers or {}), "body": body, "via": via}
    return json.loads(MYBTP_PY.http(json.dumps(req)))


def tick():
    """Let time pass for SAP AI Core (deployments move from PENDING to RUNNING by the wall clock)."""
    MYBTP_PY.tick()


def hana(op, **kw):
    kw["op"] = op
    return json.loads(MYBTP_PY.hana(json.dumps(kw, default=str)))


def embed(texts, model, kind="DOCUMENT"):
    return json.loads(MYBTP_PY.embed(json.dumps({"texts": list(texts), "model": model, "kind": kind})))


def emit(evt, data=None):
    MYBTP_PY.emit(evt, json.dumps(data or {}, default=str))


class Obj:
    """A response object: attributes from a dict (camelCase keys also as snake_case)."""

    def __init__(self, d=None, **kw):
        d = dict(d or {}, **kw)
        self._raw = d
        for k, v in d.items():
            setattr(self, k, wrap(v))
            s = snake(k)
            if s != k:
                setattr(self, s, wrap(v))

    def to_dict(self):
        return self._raw

    def __getitem__(self, k):
        return getattr(self, k)

    def __repr__(self):
        return f"{type(self).__name__}({json.dumps(self._raw, default=str)[:600]})"


def snake(k):
    out = ""
    for ch in str(k):
        out += ("_" + ch.lower()) if ch.isupper() else ch
    return out.lstrip("_")


def wrap(v):
    if isinstance(v, dict):
        return Obj(v)
    if isinstance(v, list):
        return [wrap(x) for x in v]
    return v
