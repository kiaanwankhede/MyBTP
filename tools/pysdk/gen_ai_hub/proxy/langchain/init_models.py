from .openai import ChatOpenAI, OpenAIEmbeddings


def init_llm(model_name, proxy_client=None, deployment_id=None, temperature=None, max_tokens=None, **kw):
    """A LangChain chat model for any chat model of the generative AI hub (OpenAI, Anthropic, Google, Mistral, ...)."""
    m = ChatOpenAI(proxy_model_name=model_name, proxy_client=proxy_client, deployment_id=deployment_id,
                   temperature=temperature, max_tokens=max_tokens, **kw)
    return m


def init_embedding_model(model_name, proxy_client=None, deployment_id=None, **kw):
    return OpenAIEmbeddings(proxy_model_name=model_name, proxy_client=proxy_client, deployment_id=deployment_id)
