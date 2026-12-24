"""ChatGoogleGenerativeAI and GoogleGenerativeAIEmbeddings on the deployments of SAP AI Core."""
import langchain_google_genai

from ..native.google_genai import Client


class ChatGoogleGenerativeAI(langchain_google_genai.ChatGoogleGenerativeAI):
    def __init__(self, model=None, model_name=None, proxy_model_name=None, proxy_client=None, **kw):
        super().__init__(model=model or model_name or proxy_model_name, client=Client(proxy_client=proxy_client), **kw)


class GoogleGenerativeAIEmbeddings(langchain_google_genai.GoogleGenerativeAIEmbeddings):
    def __init__(self, model=None, model_name=None, proxy_model_name=None, proxy_client=None, **kw):
        super().__init__(model=model or model_name or proxy_model_name, client=Client(proxy_client=proxy_client), **kw)


def init_chat_model(proxy_client, deployment, **kw):
    return ChatGoogleGenerativeAI(deployment.model_name, proxy_client=proxy_client, **kw)


def init_embedding_model(proxy_client, deployment, **kw):
    return GoogleGenerativeAIEmbeddings(deployment.model_name, proxy_client=proxy_client, **kw)
