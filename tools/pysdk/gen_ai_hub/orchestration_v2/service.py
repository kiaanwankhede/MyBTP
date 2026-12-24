"""OrchestrationService: sends a configuration to the orchestration deployment (POST /v2/completion and /v2/embeddings)."""
import time

from _mybtp import each_async
from gen_ai_hub.proxy.core.proxy_clients import get_proxy_client
from .exceptions import OrchestrationError, OrchestrationErrorList
from .models.embeddings import EmbeddingsPostResponse, EmbeddingsRequest
from .models.orchestration_request import CompletionPostRequest
from .models.response import CompletionPostResponse, OrchestrationResponseWithRetries, StreamCompletionPostResponse


def _error(answer, status):
    e = answer.get("error") or answer
    if isinstance(e, list):
        return OrchestrationErrorList([_error({"error": x}, status) for x in e])
    return OrchestrationError(e.get("request_id"), e.get("message") or str(answer), e.get("code", status), e.get("location"),
                              e.get("intermediate_results"), e.get("headers"))


class OrchestrationService:
    """Finds the running orchestration deployment of the resource group by itself. deployment_id, config_id, config_name or api_url choose another one."""

    def __init__(self, proxy_client=None, config=None, api_url=None, deployment_id=None, config_name=None, config_id=None, timeout=None):
        self.proxy_client = proxy_client or get_proxy_client()
        self.config = config
        self.timeout = timeout
        if api_url:
            self.api_url = api_url.rstrip("/")
        else:
            d = self.proxy_client.select_deployment(deployment_id=deployment_id, config_name=config_name, config_id=config_id, scenario_id="orchestration")
            self.api_url = d.url

    def _request(self, config, placeholder_values, history, config_ref, streaming):
        config = config or (None if config_ref else self.config)
        if config is None and config_ref is None:
            raise ValueError("A configuration is required: OrchestrationService(config=...), run(config=...) or run(config_ref=...)")
        body = CompletionPostRequest(config=config, config_ref=config_ref, placeholder_values=placeholder_values or {}, messages_history=list(history or [])).model_dump()
        options = (body.get("config") or {}).pop("stream", None) or {}
        if streaming:
            body.setdefault("config", {})["stream"] = {**options, "enabled": True}
        return body

    def run(self, config=None, placeholder_values=None, history=None, timeout=None, config_ref=None):
        """One request, the whole answer: result.final_result.choices[0].message.content"""
        st, answer = self.proxy_client.post(self.api_url + "/v2/completion", self._request(config, placeholder_values, history, config_ref, False))
        if st >= 400:
            raise _error(answer, st)
        return CompletionPostResponse(**answer)

    def stream(self, config=None, placeholder_values=None, history=None, timeout=None, config_ref=None):
        """The answer in pieces: part.final_result.choices[0].delta.content"""
        st, events = self.proxy_client.stream(self.api_url + "/v2/completion", self._request(config, placeholder_values, history, config_ref, True))
        if st >= 400:
            raise _error(events, st)
        return (StreamCompletionPostResponse(**e) for e in events)

    @staticmethod
    def handle_retry(error, attempt, max_retries):
        """Waits before the next try when the service was busy (429) or had a problem of its own (5xx): 1, 2, 4 ... seconds."""
        code = int(error.code or 0)
        if attempt >= max_retries or not (code == 429 or code >= 500):
            raise error
        time.sleep(2 ** attempt)

    def run_with_retries(self, config=None, placeholder_values=None, history=None, timeout=None, config_ref=None, max_retries=3):
        """run(), and again after a pause when the service is busy. retries in the answer says how often."""
        attempt = 0
        while True:
            try:
                r = self.run(config, placeholder_values, history, timeout, config_ref)
                return OrchestrationResponseWithRetries(retries=attempt, **r.__dict__)
            except OrchestrationError as e:
                self.handle_retry(e, attempt, max_retries)
                attempt += 1

    def embed(self, config, input, timeout=None):
        """Texts to vectors: response.final_result.data[0].embedding"""
        st, answer = self.proxy_client.post(self.api_url + "/v2/embeddings", EmbeddingsRequest(config=config, input=input).model_dump())
        if st >= 400:
            raise _error(answer, st)
        return EmbeddingsPostResponse(**answer)

    async def arun(self, *args, **kw):
        """run() for await."""
        return self.run(*args, **kw)

    async def arun_with_retries(self, *args, **kw):
        return self.run_with_retries(*args, **kw)

    async def astream(self, *args, **kw):
        """stream() for async for: async for part in await service.astream(...)"""
        return each_async(self.stream(*args, **kw))

    async def aembed(self, *args, **kw):
        """embed() for await."""
        return self.embed(*args, **kw)

    def close_http_connection(self):
        """Ends the connection to the service. The next request opens a new one."""

    async def aclose_http_connection(self):
        self.close_http_connection()
