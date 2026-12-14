_VERSION = {"v": "gen-ai-hub"}
_CACHE = {}


def set_proxy_version(version):
    _VERSION["v"] = version


def get_proxy_client(proxy_version=None, **kwargs):
    v = proxy_version or _VERSION["v"]
    if v not in ("gen-ai-hub", "aicore"):
        raise ValueError(f"Unknown proxy version {v!r}: use 'gen-ai-hub'")
    from ..gen_ai_hub_proxy.client import GenAIHubProxyClient
    key = repr(sorted(kwargs.items()))
    if kwargs or key not in _CACHE:
        _CACHE[key] = GenAIHubProxyClient(**kwargs)
    return _CACHE[key]
