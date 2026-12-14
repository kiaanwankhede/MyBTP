"""RPTClient: calls /predict on a running deployment of sap-rpt-1-small or sap-rpt-1-large."""
import json

from ...core.proxy_clients import get_proxy_client
from .models import RPTRequest, RPTResponse, _dump


class RPTError(Exception):
    def __init__(self, status, body):
        self.status_code = status
        err = (body or {}).get("error") if isinstance(body, dict) else None
        msg = err.get("message") if isinstance(err, dict) else (body.get("detail") if isinstance(body, dict) and body.get("detail") else json.dumps(body)[:500])
        super().__init__(f"{status} {msg}")


class RPTClient:
    def __init__(self, proxy_client=None, deployment_id=None, model_name=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.deployment_id = deployment_id
        self.model_name = model_name

    def _url(self, model_name):
        d = self.proxy_client.select_deployment(model_name=model_name or self.model_name or "sap-rpt-1-small", deployment_id=self.deployment_id)
        return d.url

    def predict(self, body, model_name=None, deployment_id=None):
        if deployment_id:
            self.deployment_id = deployment_id
        payload = body.model_dump() if isinstance(body, RPTRequest) else _dump(body)
        st, js = self.proxy_client.post(self._url(model_name) + "/predict", payload)
        if st >= 400:
            raise RPTError(st, js)
        return RPTResponse(js)
