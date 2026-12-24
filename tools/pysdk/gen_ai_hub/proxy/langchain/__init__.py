"""LangChain models on the generative AI hub. The models of OpenAI (and the others with its API) work with the SDK alone; Amazon and
Google need an extra: pip install "sap-ai-sdk-gen[amazon]", "[google]" or "[all]"."""
from .init_models import init_embedding_model, init_llm  # noqa: F401
from .openai import AzureChatOpenAI, AzureOpenAIEmbeddings, ChatOpenAI, OpenAI, OpenAIEmbeddings  # noqa: F401

_EXTRAS = {"ChatBedrock": "amazon", "ChatBedrockConverse": "amazon", "BedrockEmbeddings": "amazon",
           "ChatGoogleGenerativeAI": "google_genai", "GoogleGenerativeAIEmbeddings": "google_genai"}


def __getattr__(name):
    """The classes for Amazon and Google are imported when they are used, because their packages may be missing."""
    if name not in _EXTRAS:
        raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
    from importlib import import_module
    return getattr(import_module(f".{_EXTRAS[name]}", __name__), name)
