"""requests 2.34.2 (MyBTP practice build): the same API, sent through the MyBTP page. Hosts of SAP AI Core service keys
and AI_API_URL answer; GET from raw.githubusercontent.com / github.com downloads the real file; any other host fails with a
name resolution error."""
import base64
import json as _json
from urllib.parse import urlencode, urlparse, urlsplit, urlunsplit, parse_qsl

import _mybtp
from . import exceptions
from .exceptions import RequestException, ConnectionError, HTTPError, Timeout, JSONDecodeError

__version__ = "2.34.2"

REASONS = {200: "OK", 201: "Created", 202: "Accepted", 204: "No Content", 400: "Bad Request", 401: "Unauthorized",
           403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 412: "Precondition Failed",
           500: "Internal Server Error", 503: "Service Unavailable"}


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


class Response:
    def __init__(self, url, status, headers, text, method):
        self.url = url
        self.status_code = status
        self.headers = CaseInsensitiveDict(headers)
        self.text = text
        self.content = text.encode("utf-8")
        self.reason = REASONS.get(status, "")
        self.ok = status < 400
        self.encoding = "utf-8"
        self.request = type("PreparedRequest", (), {"method": method, "url": url})()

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

    def __repr__(self):
        return f"<Response [{self.status_code}]>"


def _merge_params(url, params):
    if not params:
        return url
    p = urlsplit(url)
    q = parse_qsl(p.query) + (list(params.items()) if isinstance(params, dict) else list(params))
    return urlunsplit((p.scheme, p.netloc, p.path, urlencode(q), p.fragment))


def request(method, url, params=None, data=None, json=None, headers=None, auth=None, timeout=None, files=None, **kw):
    url = _merge_params(url, params)
    h = dict(headers or {})
    body = None
    if json is not None:
        body = _json.dumps(json)
        if not any(k.lower() == "content-type" for k in h):
            h["Content-Type"] = "application/json"
    elif isinstance(data, dict) or isinstance(data, list):
        body = urlencode(data)
        if not any(k.lower() == "content-type" for k in h):
            h["Content-Type"] = "application/x-www-form-urlencoded"
    elif data is not None:
        if hasattr(data, "read"):
            data = data.read()
        body = data.decode("utf-8", "replace") if isinstance(data, (bytes, bytearray)) else str(data)
    if files:
        body = _json.dumps({"files": [str(k) for k in files]})
    if auth:
        user, pwd = auth if isinstance(auth, (tuple, list)) else (getattr(auth, "username", ""), getattr(auth, "password", ""))
        h["Authorization"] = "Basic " + base64.b64encode(f"{user}:{pwd}".encode()).decode()
    r = _mybtp.http(method, url, h, body)
    if r.get("status", 0) == 0:
        host = urlparse(url).hostname or url
        raise ConnectionError(f"HTTPSConnectionPool(host='{host}', port=443): Max retries exceeded with url: {urlparse(url).path or '/'} "
                              f"(Caused by NameResolutionError(\"<urllib3.connection.HTTPSConnection object>: Failed to resolve '{host}' "
                              f"([Errno -2] Name or service not known)\"))")
    resp = Response(url, r["status"], r.get("headers") or {}, r.get("text") or "", method.upper())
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

    def request(self, method, url, headers=None, **kw):
        h = dict(self.headers)
        h.update(headers or {})
        kw.setdefault("auth", self.auth)
        return request(method, url, headers=h, **kw)

    def get(self, url, **kw):
        return self.request("GET", url, **kw)

    def post(self, url, **kw):
        return self.request("POST", url, **kw)

    def put(self, url, **kw):
        return self.request("PUT", url, **kw)

    def patch(self, url, **kw):
        return self.request("PATCH", url, **kw)

    def delete(self, url, **kw):
        return self.request("DELETE", url, **kw)

    def close(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class auth:  # noqa: N801  (requests.auth.HTTPBasicAuth)
    class HTTPBasicAuth:
        def __init__(self, username, password):
            self.username, self.password = username, password
