"""create_agent (LangChain 1.x): a model that calls tools in a loop until it answers, built on LangGraph."""


def create_agent(model, tools=None, system_prompt=None, checkpointer=None, **kw):
    from langgraph.prebuilt import create_react_agent
    return create_react_agent(model, tools or [], prompt=system_prompt, checkpointer=checkpointer)
