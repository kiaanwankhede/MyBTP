"""httpx 0.29.0 (practice build): get, post ..., Client with base_url, AsyncClient and streams. It reaches the same hosts as the
practice build of requests, which does the sending."""
import requests
from _mybtp import each_async

__version__ = "0.29.0"


class HTTPError(Exception):
    """request: what was sent."""

    def __init__(self, message, *, request=None):
        super().__init__(message)
        self.request = request


class RequestError(HTTPError):
    pass


class TransportError(RequestError):
    pass


class ConnectError(TransportError):
    pass


class TimeoutException(TransportError):
    pass


class UnsupportedProtocol(TransportError):
    pass


class HTTPStatusError(HTTPError):
    def __init__(self, message, *, request, response):
        super().__init__(message, request=request)
        self.response = response


class Timeout:
    """Accepted for the sake of real programs; the practice hosts answer at once."""

    def __init__(self, timeout=5.0, **_):
        self.timeout = timeout


class Limits(Timeout):
    pass


class BasicAuth:
    def __init__(self, username, password):
        self.username, self.password = username, password


class Response:
    """The response of requests with the names of httpx."""

    def __init__(self, sent):
        self._sent, self.request, self.elapsed = sent, sent.request, sent.elapsed
        self.status_code, self.headers, self.url, self.reason_phrase = sent.status_code, sent.headers, sent.url, sent.reason

    text = property(lambda self: self._sent.text)
    content = property(lambda self: self._sent.content)
    is_success = property(lambda self: 200 <= self.status_code < 300)
    is_error = property(lambda self: self.status_code >= 400)
    is_client_error = property(lambda self: 400 <= self.status_code < 500)
    is_server_error = property(lambda self: self.status_code >= 500)

    def json(self, **kw):
        return self._sent.json(**kw)

    def raise_for_status(self):
        if self.is_error:
            kind = "Client" if self.is_client_error else "Server"
            raise HTTPStatusError(f"{kind} error '{self.status_code} {self.reason_phrase}' for url '{self.url}'\nFor more information check: "
                                  f"https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/{self.status_code}", request=self.request, response=self)
        return self

    def read(self):
        return self.content

    def iter_lines(self):
        yield from self.text.splitlines()

    def iter_text(self, chunk_size=None):
        yield from [self.text]

    def iter_bytes(self, chunk_size=None):
        yield from self._sent.iter_content(chunk_size)

    async def aread(self):
        return self.content

    def aiter_lines(self):
        return each_async(self.iter_lines())

    def aiter_text(self, chunk_size=None):
        return each_async(self.iter_text(chunk_size))

    def aiter_bytes(self, chunk_size=None):
        return each_async(self.iter_bytes(chunk_size))

    def close(self):
        """The whole answer is here already."""

    async def aclose(self):
        """The whole answer is here already."""

    def __repr__(self):
        return f"<Response [{self.status_code} {self.reason_phrase}]>"


def request(method, url, *, params=None, content=None, data=None, files=None, json=None, headers=None, auth=None, timeout=None, **_):
    try:
        return Response(requests.request(method, url, params=params, data=content if content is not None else data, files=files, json=json, headers=headers, auth=auth))
    except requests.exceptions.MissingSchema:
        raise UnsupportedProtocol("Request URL is missing an 'http://' or 'https://' protocol.") from None
    except requests.exceptions.ConnectionError:
        raise ConnectError("[Errno -2] Name or service not known") from None


class _Stream:
    """with client.stream("GET", url) as response: for line in response.iter_lines(): ..."""

    def __init__(self, send):
        self._send = send

    def __enter__(self):
        return self._send()

    def __exit__(self, *exc):
        """The whole answer is here already."""

    async def __aenter__(self):
        return self._send()

    async def __aexit__(self, *exc):
        """The whole answer is here already."""


def stream(method, url, **kw):
    return _Stream(lambda: request(method, url, **kw))


class _Client:
    """What every request of a client shares: base_url, headers, params and auth."""

    def __init__(self, *, base_url="", headers=None, params=None, auth=None, timeout=5.0, event_hooks=None, **_):
        self.base_url, self.headers, self.params, self.auth, self.timeout = str(base_url), dict(headers or {}), dict(params or {}), auth, timeout

    def _request(self, method, url, headers=None, params=None, **kw):
        if "://" not in str(url) and self.base_url:
            url = f"{self.base_url.rstrip('/')}/{str(url).lstrip('/')}"
        kw.setdefault("auth", self.auth)
        return request(method, url, headers={**self.headers, **(headers or {})}, params={**self.params, **(params or {})}, **kw)

    def stream(self, method, url, **kw):
        return _Stream(lambda: self._request(method, url, **kw))


def _verb(method):
    def call(url, **kw):
        return request(method, url, **kw)

    def of_client(self, url, **kw):
        return self.request(method, url, **kw)
    call.__name__ = of_client.__name__ = method.lower()
    return call, of_client


class Client(_Client):
    def request(self, method, url, **kw):
        return self._request(method, url, **kw)

    def close(self):
        """No connection stays open."""

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


class AsyncClient(_Client):
    """The same calls with await."""

    async def request(self, method, url, **kw):
        return self._request(method, url, **kw)

    async def aclose(self):
        """No connection stays open."""

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        await self.aclose()


for _method in ("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"):
    _call, _of_client = _verb(_method)
    globals()[_method.lower()] = _call
    setattr(Client, _method.lower(), _of_client)
    setattr(AsyncClient, _method.lower(), _of_client)
