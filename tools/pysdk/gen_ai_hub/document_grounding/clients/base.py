from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client

PATH = "/lm/document-grounding"


class GroundingClient:
    """What the three clients share: the token, the resource group and the headers of the proxy client."""

    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.rest_client = self.proxy_client.ai_core_client.rest_client

    def _send(self, method, path, body=None, params=None, with_headers=False):
        return self.rest_client.request(method, PATH + path, body.model_dump() if hasattr(body, "model_dump") else body, params=params,
                                        resource_group=self.proxy_client.resource_group, headers=self.proxy_client.get_additional_headers(),
                                        with_headers=with_headers)

    def _page(self, path, top, skip, count):
        """A list: the first top entries after skip. count=True counts all entries."""
        return self._send("GET", path, params={"$top": top, "$skip": skip, "$count": str(count).lower() if count is not None else None})
