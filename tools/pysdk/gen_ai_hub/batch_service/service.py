"""The client of the batch service. Every method also exists for asyncio with an a in front: acreate, alist, aget, aget_status, acancel, adelete."""
from ai_api_client_sdk.exception import AIAPIRequestException, AIAPIServerException
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client
from .exceptions import BatchServiceError
from .models import (BatchCancelResponse, BatchCreateRequest, BatchCreateResponse, BatchDeleteResponse, BatchDetailResponse, BatchInput,
                     BatchListResponse, BatchOutput, BatchSpec, BatchStatusResponse)

PATH = "/llm-batch-service/v1/batches"


class BatchService:
    def __init__(self, proxy_client=None):
        self.proxy_client = proxy_client or get_proxy_client()

    def _send(self, method, path, answer, body=None):
        try:
            js = self.proxy_client.ai_core_client.rest_client.request(method, PATH + path, body, resource_group=self.proxy_client.resource_group,
                                                                      headers=self.proxy_client.get_additional_headers())
        except (AIAPIServerException, AIAPIRequestException) as e:
            raise BatchServiceError(e.error_message or str(e), e.status_code) from e
        return answer(**js)

    def create(self, type, input_uri, output_uri, provider, model):
        """Starts a job and returns at once. type is always "llm-native"."""
        body = BatchCreateRequest(type=type, input=BatchInput(uri=input_uri), output=BatchOutput(uri=output_uri), spec=BatchSpec(provider=provider, model=model))
        return self._send("POST", "", BatchCreateResponse, body.model_dump())

    def list(self):
        """The jobs of the resource group."""
        return self._send("GET", "", BatchListResponse)

    def get(self, batch_id):
        return self._send("GET", f"/{batch_id}", BatchDetailResponse)

    def get_status(self, batch_id):
        return self._send("GET", f"/{batch_id}/status", BatchStatusResponse)

    def cancel(self, batch_id):
        """Stops a job that has not ended: CANCELLING, then CANCELLED."""
        return self._send("PATCH", f"/{batch_id}/cancel", BatchCancelResponse)

    def delete(self, batch_id):
        """Removes the record of an ended job. The files in the object store stay."""
        return self._send("DELETE", f"/{batch_id}", BatchDeleteResponse)

    def close_http_connection(self):
        pass

    async def acreate(self, type, input_uri, output_uri, provider, model):
        return self.create(type, input_uri, output_uri, provider, model)

    async def alist(self):
        return self.list()

    async def aget(self, batch_id):
        return self.get(batch_id)

    async def aget_status(self, batch_id):
        return self.get_status(batch_id)

    async def acancel(self, batch_id):
        return self.cancel(batch_id)

    async def adelete(self, batch_id):
        return self.delete(batch_id)

    async def aclose_http_connection(self):
        pass
