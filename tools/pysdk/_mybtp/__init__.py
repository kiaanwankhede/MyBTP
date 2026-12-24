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


def sse(text):
    """The JSON objects of a streamed answer (lines that start with "data:")."""
    for line in str(text or "").splitlines():
        data = line[5:].strip() if line.startswith("data:") else ""
        if data and data != "[DONE]":
            yield json.loads(data)


class Obj:
    """A response object: attributes from a dict (camelCase keys also as snake_case)."""
    _nested = None  # the class of the objects inside (Obj when it is not set)
    _optional = ()  # fields that are None when an answer comes without them

    def __init__(self, d=None, **kw):
        d = dict(d or {}, **kw)
        self._raw = d
        for k, v in d.items():
            x = wrap(v, type(self)._nested or Obj)
            setattr(self, k, x)
            s = snake(k)
            if s != k:
                setattr(self, s, x)

    def __getattr__(self, k):
        if k in type(self)._optional:
            return None
        raise AttributeError(f"{type(self).__name__!r} object has no attribute {k!r}")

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


def wrap(v, cls=Obj):
    if isinstance(v, dict):
        return cls(v)
    if isinstance(v, list):
        return [wrap(x, cls) for x in v]
    return v


class Async:
    """The same calls for await: methods become coroutines and generators async generators. Calls that a class names in _opens
    are for "async with"."""

    def __init__(self, target):
        self._target = target

    def __getattr__(self, name):
        x = getattr(self._target, name)
        if not callable(x):
            return x if x is None or isinstance(x, (str, int, float, list, dict)) else Async(x)
        if name in (getattr(self._target, "_opens", None) or ()):
            return lambda *args, **kw: AsyncManager(x(*args, **kw))

        async def call(*args, **kw):
            r = x(*args, **kw)
            return each_async(r) if hasattr(r, "__next__") else r
        return call

    def __aiter__(self):
        return each_async(self._target)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False


class AsyncManager:
    """A with statement of the library as "async with"."""

    def __init__(self, manager):
        self._manager = manager

    async def __aenter__(self):
        return Async(self._manager.__enter__())

    async def __aexit__(self, *exc):
        return self._manager.__exit__(*exc)


async def each_async(items):
    """An iterator for async for."""
    for x in items:
        yield x
