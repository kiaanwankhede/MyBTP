"""create_agent (LangChain 1.x): a model that calls tools in a loop until it answers, built on LangGraph."""


def create_agent(model, tools=None, *, system_prompt=None, response_format=None, checkpointer=None, **kw):
    """The steps of the graph are "model" and "tools". With response_format (a pydantic class) the result has structured_response too."""
    from langgraph.prebuilt import agent_graph
    if isinstance(model, str):
        from openai import OpenAIError
        raise OpenAIError(f"The model {model!r} would be called at its provider with an API key of your own. For a model of SAP AI Core give the "
                          'object: create_agent(init_llm("gpt-5-mini"), ...) with init_llm from gen_ai_hub.proxy.langchain.')
    return agent_graph("model", model, tools, system_prompt, response_format, checkpointer)
