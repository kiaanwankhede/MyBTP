"""create_react_agent, ToolNode and tools_condition."""
import json

from langchain_core.messages import AIMessage, SystemMessage, ToolMessage
from langchain_core.tools import StructuredTool

from ..graph import END, START, MessagesState, StateGraph


class ToolNode:
    def __init__(self, tools):
        self.tools = {t.name: t for t in (x if hasattr(x, "invoke") else StructuredTool(x) for x in tools)}

    def invoke(self, state, config=None):
        last = state["messages"][-1]
        out = []
        for tc in getattr(last, "tool_calls", []) or []:
            t = self.tools.get(tc["name"])
            if t is None:
                content = f"Error: {tc['name']} is not a valid tool, try one of [{', '.join(self.tools)}]."
            else:
                try:
                    r = t.invoke(tc["args"])
                    content = r if isinstance(r, str) else json.dumps(r, default=str)
                except Exception as e:  # the model sees tool errors
                    content = f"Error: {e!r}\n Please fix your mistakes."
            out.append(ToolMessage(content, tool_call_id=tc["id"], name=tc["name"]))
        return {"messages": out}


def tools_condition(state):
    msgs = state["messages"] if isinstance(state, dict) else state
    return "tools" if getattr(msgs[-1], "tool_calls", None) else END


def agent_graph(node, model, tools, prompt, schema, checkpointer):
    """The loop of an agent: the model, the tools that it wants, the model again. node: the name of the step with the model. schema: the
    last answer comes a second time as data (structured_response)."""
    tools = [x if hasattr(x, "invoke") else StructuredTool(x) for x in tools or []]
    bound = model.bind_tools(tools) if tools else model
    if schema is not None and not isinstance(schema, (type, dict)):
        schema = getattr(schema, "schema", schema)  # ToolStrategy(Answer) and ProviderStrategy(Answer) hold the class

    def ask(state):
        msgs = list(state["messages"])
        if prompt:
            msgs = [SystemMessage(prompt if isinstance(prompt, str) else getattr(prompt, "content", str(prompt)))] + msgs
        answer = bound.invoke(msgs)
        if schema is None or answer.tool_calls:
            return {"messages": [answer]}
        return {"messages": [answer], "structured_response": model.with_structured_output(schema).invoke(msgs)}

    g = StateGraph(MessagesState)
    g.add_node(node, ask)
    g.add_edge(START, node)
    if tools:
        g.add_node("tools", ToolNode(tools))
        g.add_conditional_edges(node, tools_condition, {"tools": "tools", END: END})
        g.add_edge("tools", node)
    else:
        g.add_edge(node, END)
    return g.compile(checkpointer=checkpointer)


def create_react_agent(model, tools, prompt=None, checkpointer=None, state_modifier=None, response_format=None, **kw):
    return agent_graph("agent", model, tools, prompt or state_modifier, response_format, checkpointer)
