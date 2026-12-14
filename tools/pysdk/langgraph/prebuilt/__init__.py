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


def create_react_agent(model, tools, prompt=None, checkpointer=None, state_modifier=None, **kw):
    tools = [x if hasattr(x, "invoke") else StructuredTool(x) for x in tools]
    bound = model.bind_tools(tools) if tools else model
    prompt = prompt or state_modifier

    def agent(state):
        msgs = list(state["messages"])
        if prompt:
            msgs = [SystemMessage(prompt if isinstance(prompt, str) else getattr(prompt, "content", str(prompt)))] + msgs
        return {"messages": [bound.invoke(msgs)]}

    g = StateGraph(MessagesState)
    g.add_node("agent", agent)
    g.add_edge(START, "agent")
    if tools:
        g.add_node("tools", ToolNode(tools))
        g.add_conditional_edges("agent", tools_condition, {"tools": "tools", END: END})
        g.add_edge("tools", "agent")
    else:
        g.add_edge("agent", END)
    return g.compile(checkpointer=checkpointer)
