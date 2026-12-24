"""ChatBedrock, ChatBedrockConverse and BedrockEmbeddings on the deployments of SAP AI Core."""
import langchain_aws

from ..native.amazon import Session

_WHERE = ("deployment_id", "config_name", "config_id", "model_version", "proxy_client")


def _client(model_name, kw):
    """The client of the deployment that the parameters describe, and the name of its model."""
    model_name = model_name or kw.pop("proxy_model_name", None) or kw.pop("model", None)
    client = Session().client(model_name=model_name, **{k: kw.pop(k) for k in _WHERE if k in kw})
    return client, client.deployment.model_name


class ChatBedrock(langchain_aws.ChatBedrock):
    def __init__(self, model_name=None, **kw):
        client, name = _client(model_name, kw)
        super().__init__(model_id=name, client=client, **kw)


class ChatBedrockConverse(langchain_aws.ChatBedrockConverse):
    def __init__(self, model_name=None, **kw):
        client, name = _client(model_name, kw)
        super().__init__(model_id=name, client=client, **kw)


class BedrockEmbeddings(langchain_aws.BedrockEmbeddings):
    def __init__(self, model_name=None, **kw):
        client, name = _client(model_name, kw)
        super().__init__(model_id=name, client=client, **kw)


def init_chat_model(proxy_client, deployment, top_k=None, top_p=None, model_kwargs=None, **kw):
    where = {"deployment_id": deployment.deployment_id, "proxy_client": proxy_client}
    if deployment.model_name.startswith("anthropic--"):
        extra = {k: v for k, v in {"top_k": top_k, "top_p": top_p}.items() if v is not None}
        return ChatBedrock(deployment.model_name, **where, model_kwargs={**extra, **(model_kwargs or {})}, **kw)
    return ChatBedrockConverse(deployment.model_name, **where, top_p=top_p, **kw)


def init_embedding_model(proxy_client, deployment, **kw):
    return BedrockEmbeddings(deployment.model_name, deployment_id=deployment.deployment_id, proxy_client=proxy_client, **kw)
