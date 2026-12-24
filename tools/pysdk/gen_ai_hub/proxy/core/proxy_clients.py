"""Which kind of client the SDK works with (there is one, "gen-ai-hub"), and the client that is shared when none is given."""
import contextlib

_VERSION = {"v": "gen-ai-hub"}
_CACHE = {}


def set_proxy_version(version):
    _VERSION["v"] = version


def get_proxy_version():
    return _VERSION["v"]


@contextlib.contextmanager
def proxy_version_context(version):
    """with proxy_version_context("gen-ai-hub"): ..."""
    before = get_proxy_version()
    set_proxy_version(version)
    try:
        yield
    finally:
        set_proxy_version(before)


def get_proxy_client(proxy_version=None, **kwargs):
    """The shared GenAIHubProxyClient. The same arguments give the same client."""
    v = proxy_version or _VERSION["v"]
    if v not in ("gen-ai-hub", "aicore"):
        raise ValueError(f"Unknown proxy version {v!r}: use 'gen-ai-hub'")
    from ..gen_ai_hub_proxy.client import GenAIHubProxyClient
    key = repr(sorted(kwargs.items()))
    if key not in _CACHE:
        _CACHE[key] = GenAIHubProxyClient(**kwargs)
    return _CACHE[key]
