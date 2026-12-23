"""requests 2.34.2 (MyBTP practice build): the same API, sent through the MyBTP page. Hosts of SAP AI Core and SAP Document AI
service keys answer; GET from raw.githubusercontent.com / github.com downloads the real file; any other host fails with a
name resolution error."""
import base64
import json as _json
import os
import uuid
from datetime import timedelta
from time import perf_counter
from urllib.parse import urlencode, urlparse, urlsplit, urlunsplit, parse_qsl

import _mybtp
from . import adapters, auth, exceptions
from .auth import HTTPBasicAuth
from .exceptions import RequestException, ConnectionError, HTTPError, Timeout, JSONDecodeError

__version__ = "2.34.2"

REASONS = {200: "OK", 201: "Created", 202: "Accepted", 204: "No Content", 400: "Bad Request", 401: "Unauthorized",
           403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 412: "Precondition Failed",
           413: "Payload Too Large", 415: "Unsupported Media Type", 422: "Unprocessable Entity", 429: "Too Many Requests",
           500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable"}


class _Codes:
    """requests.codes.ok, requests.codes.not_found, ..."""

    def __init__(self):
        for code, reason in REASONS.items():
            setattr(self, reason.lower().replace(" ", "_").replace("-", "_"), code)


codes = _Codes()


class CaseInsensitiveDict(dict):
    def __init__(self, d=None):
        super().__init__()
        for k, v in (d or {}).items():
            self[k] = v

    def __setitem__(self, k, v):
        super().__setitem__(str(k).lower(), v)

    def __getitem__(self, k):
        return super().__getitem__(str(k).lower())

    def get(self, k, default=None):
        return super().get(str(k).lower(), default)

    def __contains__(self, k):
        return super().__contains__(str(k).lower())


class PreparedRequest:
    def __init__(self, method, url, headers, body):
        self.method, self.url, self.headers, self.body = method, url, CaseInsensitiveDict(headers), body

    def __repr__(self):
        return f"<PreparedRequest [{self.method}]>"


class Response:
    def __init__(self, url, status, headers, text, method, request=None):
        self.url = url
        self.status_code = status
        self.headers = CaseInsensitiveDict(headers)
        self.text = text
        self.content = text.encode("utf-8")
        self.reason = REASONS.get(status, "")
        self.ok = status < 400
        self.encoding = "utf-8"
        self.elapsed = timedelta(0)
        self.history = []
        self.request = request or PreparedRequest(method, url, {}, None)

    def json(self, **kw):
        try:
            return _json.loads(self.text, **kw)
        except ValueError as e:
            raise JSONDecodeError(str(e), self.text, 0) from None

    def raise_for_status(self):
        if self.status_code >= 400:
            kind = "Client" if self.status_code < 500 else "Server"
            raise HTTPError(f"{self.status_code} {kind} Error: {self.reason} for url: {self.url}", response=self)

    def iter_lines(self, decode_unicode=False):
        for line in self.text.splitlines():
            yield line if decode_unicode else line.encode()

    def iter_content(self, chunk_size=1, decode_unicode=False):
        for i in range(0, len(self.content), chunk_size or len(self.content) or 1):
            yield self.content[i:i + (chunk_size or len(self.content))]

    def close(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def __bool__(self):
        return self.ok

    def __repr__(self):
        return f"<Response [{self.status_code}]>"


def _pairs(x):
    """A dict or a list of pairs as a flat list; a list as value repeats the name, None leaves it out."""
    out = []
    for k, v in (x.items() if hasattr(x, "items") else x or []):
        for one in (v if isinstance(v, (list, tuple)) else [v]):
            if one is not None:
                out.append((k, one))
    return out


def _merge_params(url, params):
    if not params:
        return url
    p = urlsplit(url)
    q = parse_qsl(p.query, keep_blank_values=True) + (parse_qsl(params) if isinstance(params, str) else _pairs(params))
    return urlunsplit((p.scheme, p.netloc, p.path, urlencode(q), p.fragment))


def _text(v):
    return v.decode("utf-8", "replace") if isinstance(v, (bytes, bytearray)) else str(v)


def _form(data, files):
    """The parts of a multipart form. A file is given as an open file, as bytes or text, or as (name, content[, type])."""
    if isinstance(data, (str, bytes)):
        raise ValueError("Data must not be a string.")
    parts = [{"name": str(k), "value": _text(v)} for k, v in _pairs(data)]
    for k, v in (files.items() if hasattr(files, "items") else files):
        name, kind = None, ""
        if isinstance(v, (tuple, list)):
            name, content = v[0], v[1]
            kind = (v[2] if len(v) > 2 else "") or ""
        else:
            content = v
            own = getattr(v, "name", None)
            name = os.path.basename(own) if isinstance(own, str) and own[:1] not in "<" else str(k)
        if hasattr(content, "read"):
            content = content.read()
        if content is None:
            continue
        raw = content if isinstance(content, (bytes, bytearray)) else str(content).encode("utf-8")
        if name is None:
            parts.append({"name": str(k), "value": _text(raw)})
        else:
            parts.append({"name": str(k), "file": {"name": str(name), "type": kind, "b64": base64.b64encode(raw).decode()}})
    return {"__multipart": parts}


def request(method, url, params=None, data=None, json=None, headers=None, auth=None, timeout=None, files=None, **kw):
    if "://" not in str(url):
        raise exceptions.MissingSchema(f"Invalid URL {str(url)!r}: No scheme supplied. Perhaps you meant https://{url}?")
    url = _merge_params(url, params)
    h = {k: _text(v) for k, v in dict(headers or {}).items() if v is not None}

    def content_type(v):  # a type that the caller has set stays, also when it is wrong
        if not any(k.lower() == "content-type" for k in h):
            h["Content-Type"] = v

    body = None
    if files:
        body = _form(data, files)
        content_type("multipart/form-data; boundary=" + uuid.uuid4().hex)
    elif json is not None and not data:
        body = _json.dumps(json)
        content_type("application/json")
    elif isinstance(data, (dict, list, tuple)):
        body = urlencode(_pairs(data))
        content_type("application/x-www-form-urlencoded")
    elif data is not None:
        body = _text(data.read() if hasattr(data, "read") else data)
    if auth:
        user, pwd = auth if isinstance(auth, (tuple, list)) else (getattr(auth, "username", ""), getattr(auth, "password", ""))
        h = {k: v for k, v in h.items() if k.lower() != "authorization"}
        h["Authorization"] = "Basic " + base64.b64encode(f"{user}:{pwd}".encode()).decode()
    t0 = perf_counter()
    r = _mybtp.http(method, url, h, body)
    if r.get("status", 0) == 0:
        host = urlparse(url).hostname or url
        raise ConnectionError(f"HTTPSConnectionPool(host='{host}', port=443): Max retries exceeded with url: {urlparse(url).path or '/'} "
                              f"(Caused by NameResolutionError(\"<urllib3.connection.HTTPSConnection object>: Failed to resolve '{host}' "
                              f"([Errno -2] Name or service not known)\"))")
    resp = Response(url, r["status"], r.get("headers") or {}, r.get("text") or "", method.upper(), PreparedRequest(method.upper(), url, h, body))
    resp.elapsed = timedelta(seconds=perf_counter() - t0)
    if r.get("b64") is not None:
        resp.content = base64.b64decode(r["b64"])
        resp.text = resp.content.decode("utf-8", "replace")
    return resp


def get(url, params=None, **kw):
    return request("GET", url, params=params, **kw)


def post(url, data=None, json=None, **kw):
    return request("POST", url, data=data, json=json, **kw)


def put(url, data=None, **kw):
    return request("PUT", url, data=data, **kw)


def patch(url, data=None, **kw):
    return request("PATCH", url, data=data, **kw)


def delete(url, **kw):
    return request("DELETE", url, **kw)


def head(url, **kw):
    return request("HEAD", url, **kw)


class Session:
    def __init__(self):
        self.headers = CaseInsensitiveDict({"User-Agent": "python-requests/2.34.2"})
        self.auth = None
        self.params = {}
        self.verify = True
        self.adapters = {}
        self.mount("https://", adapters.HTTPAdapter())
        self.mount("http://", adapters.HTTPAdapter())

    def mount(self, prefix, adapter):
        self.adapters[prefix] = adapter

    def get_adapter(self, url):
        found = [p for p in self.adapters if url.lower().startswith(p.lower())]
        if not found:
            raise exceptions.InvalidSchema(f"No connection adapters were found for {url!r}")
        return self.adapters[max(found, key=len)]

    def request(self, method, url, headers=None, params=None, **kw):
        h = dict(self.headers)
        h.update({str(k).lower(): v for k, v in dict(headers or {}).items()})
        kw.setdefault("auth", self.auth)
        return request(method, url, headers=h, params=_pairs(self.params) + (parse_qsl(params) if isinstance(params, str) else _pairs(params)), **kw)

    def get(self, url, **kw):
        return self.request("GET", url, **kw)

    def head(self, url, **kw):
        return self.request("HEAD", url, **kw)

    def post(self, url, data=None, json=None, **kw):
        return self.request("POST", url, data=data, json=json, **kw)

    def put(self, url, data=None, **kw):
        return self.request("PUT", url, data=data, **kw)

    def patch(self, url, data=None, **kw):
        return self.request("PATCH", url, data=data, **kw)

    def delete(self, url, **kw):
        return self.request("DELETE", url, **kw)

    def close(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def session():
    return Session()
