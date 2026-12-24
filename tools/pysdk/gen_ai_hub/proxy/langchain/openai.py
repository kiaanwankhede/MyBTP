"""ChatOpenAI, OpenAI and OpenAIEmbeddings for the deployments that speak the API of OpenAI (GPT, Mistral, Sonar ...)."""
import langchain_openai

from ..core.proxy_clients import get_proxy_client
from ..native.openai.clients import OpenAI as Client

WHERE = ("model_version", "deployment_id", "config_name", "config_id")


def _deployment(name, kw):
    """The client of the hub, and the deployment that the parameters describe."""
    where, pc = {k: kw.pop(k) for k in WHERE if k in kw}, kw.pop("proxy_client", None) or get_proxy_client()
    names = [name, *(kw.pop(k, None) for k in ("proxy_model_name", "model_name", "model"))]
    return Client(pc), pc.select_deployment(model_name=next(filter(None, names), None), **where)


class ChatOpenAI(langchain_openai.ChatOpenAI):
    def __init__(self, proxy_model_name=None, **kw):
        client, self.deployment = _deployment(proxy_model_name, kw)
        self.proxy_client = client.proxy_client
        super().__init__(self.deployment.model_name, client=client, **kw)

    def _where(self):
        return {"deployment_id": self.deployment.deployment_id}

    def __repr__(self):
        return f"{type(self).__name__}(proxy_model_name={self.model_name!r}, deployment_id={self.deployment.deployment_id!r})"


class OpenAI(langchain_openai.OpenAI):
    """A model that takes a text and gives a text."""
    chat_class = ChatOpenAI


class OpenAIEmbeddings(langchain_openai.OpenAIEmbeddings):
    def __init__(self, proxy_model_name=None, **kw):
        client, self.deployment = _deployment(proxy_model_name, kw)
        self.proxy_client = client.proxy_client
        super().__init__(self.deployment.model_name, client=client, **kw)

    def _where(self):
        return {"deployment_id": self.deployment.deployment_id}


AzureChatOpenAI = ChatOpenAI
AzureOpenAIEmbeddings = OpenAIEmbeddings


def init_chat_model(proxy_client, deployment, top_k=None, **kw):
    return ChatOpenAI(deployment_id=deployment.deployment_id, proxy_client=proxy_client, **kw)


def init_embedding_model(proxy_client, deployment, **kw):
    return OpenAIEmbeddings(deployment_id=deployment.deployment_id, proxy_client=proxy_client, **kw)
