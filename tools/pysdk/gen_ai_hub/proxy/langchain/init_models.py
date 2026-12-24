"""init_llm and init_embedding_model: one way to create any model. The deployment tells which provider runs it, and so the class."""
from importlib import import_module

from ..core.proxy_clients import get_proxy_client

_EXTRA = {"amazon": "amazon", "google_genai": "google"}


def _module(deployment):
    """The module of this package that fits the deployment: openai, amazon or google_genai."""
    name, executable = deployment.model_name or "", deployment.executable_id
    family = ("amazon" if executable == "aws-bedrock" or name.startswith(("anthropic--", "amazon--")) else
              "google_genai" if executable == "gcp-vertexai" or name.startswith("gemini") else "openai")
    try:
        return import_module(f".{family}", __package__)
    except ModuleNotFoundError as e:
        raise ImportError(f"{e}. {name} needs an extra of the SDK: pip install \"sap-ai-sdk-gen[{_EXTRA.get(family)}]\"") from e


def _deployment(model_name, proxy_client, where):
    pc = proxy_client or get_proxy_client()
    names = ("model_version", "deployment_id", "config_name", "config_id")
    return pc, pc.select_deployment(model_name=model_name, **{k: where.pop(k) for k in names if k in where})


def init_llm(model_name=None, proxy_client=None, temperature=None, max_tokens=None, top_k=None, top_p=None, init_func=None, **kw):
    """A LangChain chat model for any chat model of the generative AI hub."""
    pc, deployment = _deployment(model_name, proxy_client, kw)
    settings = {"temperature": temperature, "max_tokens": max_tokens, "top_k": top_k, "top_p": top_p}
    settings = {k: v for k, v in settings.items() if v is not None}
    return (init_func or _module(deployment).init_chat_model)(pc, deployment, **settings, **kw)


def init_embedding_model(model_name=None, proxy_client=None, init_func=None, **kw):
    """A LangChain embedding model for any embedding model of the generative AI hub."""
    pc, deployment = _deployment(model_name, proxy_client, kw)
    return (init_func or _module(deployment).init_embedding_model)(pc, deployment, **kw)
