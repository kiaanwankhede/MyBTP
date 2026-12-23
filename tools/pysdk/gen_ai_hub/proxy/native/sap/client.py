"""RPTClient: sends a table to /predict of a running SAP RPT deployment."""
import json

from ...core.proxy_clients import get_proxy_client
from .exceptions import RPTException
from .models import ErrorResponseDetails, ResponseStatus, RPTRequest, RPTResponse, dump


def _error(code, js):
    if isinstance(js, dict) and isinstance(js.get("status"), dict):
        detail = [ErrorResponseDetails(**d) for d in js["detail"]] if isinstance(js.get("detail"), list) else None
        return RPTException(ResponseStatus(**js["status"]), detail)
    err = js.get("error") if isinstance(js, dict) else None
    text = err.get("message") if isinstance(err, dict) else json.dumps(js)[:500]
    return RPTException(ResponseStatus(code=code, message=text))


class RPTClient:
    def __init__(self, proxy_client=None, timeout=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.timeout = timeout

    def _url(self, deployment_url, model_name, model_version, kwargs):
        if deployment_url:
            return deployment_url.rstrip("/")
        if not model_name and not kwargs:
            raise ValueError("Give model_name or deployment_url: the client looks for a running deployment of this model")
        return self.proxy_client.select_deployment(model_name=model_name, model_version=model_version, **kwargs).url

    def predict(self, body, deployment_url=None, model_name=None, model_version=None, timeout=None, **kwargs):
        url = self._url(deployment_url, model_name, model_version, kwargs)
        payload = body.model_dump() if isinstance(body, RPTRequest) else dump(body)
        code, js = self.proxy_client.post(url + "/predict", payload)
        if code >= 400:
            raise _error(code, js)
        return RPTResponse(**js)

    async def apredict(self, body, deployment_url=None, model_name=None, model_version=None, timeout=None, **kwargs):
        return self.predict(body, deployment_url, model_name, model_version, timeout, **kwargs)
