"""AgentExecutor and create_tool_calling_agent. New programs take langchain.agents.create_agent."""
import json

from langchain_core.messages import AIMessage, ToolMessage
from langchain_core.runnables import Runnable, RunnablePassthrough
from langchain_core.tools import Tool, tool  # noqa: F401


class AgentAction:
    """A step of the agent: the tool and its input."""

    def __init__(self, tool, tool_input, log, message_log=None, tool_call_id=None):
        self.tool, self.tool_input, self.log, self.message_log, self.tool_call_id = tool, tool_input, log, message_log, tool_call_id

    def __repr__(self):
        return f"ToolAgentAction(tool={self.tool!r}, tool_input={self.tool_input!r}, log={self.log!r}, tool_call_id={self.tool_call_id!r})"


def _scratchpad(inputs):
    """The steps so far as messages: what the model asked for, and what the tools answered."""
    out = []
    for action, observation in inputs.get("intermediate_steps", []):
        if not out or out[-1] is not action.message_log and action.message_log not in out:
            out.append(action.message_log)
        out.append(ToolMessage(observation if isinstance(observation, str) else json.dumps(observation, ensure_ascii=False, default=str), tool_call_id=action.tool_call_id, name=action.tool))
    return out


def create_tool_calling_agent(llm, tools, prompt):
    """prompt: a ChatPromptTemplate with ("placeholder", "{agent_scratchpad}") for the steps of the agent."""
    if "agent_scratchpad" not in [*prompt.input_variables, *prompt.optional_variables]:
        raise ValueError("Prompt missing required variables: {'agent_scratchpad'}")
    return RunnablePassthrough.assign(agent_scratchpad=_scratchpad) | prompt | llm.bind_tools(tools)


class AgentExecutor(Runnable):
    """Runs the agent and its tools until the model answers, at most max_iterations times."""

    def __init__(self, agent, tools, verbose=False, max_iterations=15, return_intermediate_steps=False, handle_parsing_errors=False, memory=None, **kw):
        self.agent, self.tools, self.verbose, self.max_iterations = agent, {t.name: t for t in tools}, verbose, max_iterations
        self.return_intermediate_steps, self.memory = return_intermediate_steps, memory

    def _say(self, text):
        if self.verbose:
            print(text)

    def _step(self, call, message):
        self._say(f"\nInvoking: `{call['name']}` with `{call['args']}`\n")
        action = AgentAction(call["name"], call["args"], f"\nInvoking: `{call['name']}` with `{call['args']}`\n\n\n", message, call["id"])
        known = self.tools.get(call["name"])
        seen = known.invoke(call["args"]) if known else f"{call['name']} is not a valid tool, try one of [{', '.join(self.tools)}]."
        self._say(seen)
        return action, seen

    def invoke(self, input, config=None, **kw):
        input = input if isinstance(input, dict) else {"input": input}
        inputs, steps, output = {**input, **(self.memory.load_memory_variables(input) if self.memory else {})}, [], None
        self._say("> Entering new AgentExecutor chain...")
        for _ in range(self.max_iterations):
            message: AIMessage = self.agent.invoke({**inputs, "intermediate_steps": steps})
            if not message.tool_calls:
                output = message.text
                break
            steps += [self._step(c, message) for c in message.tool_calls]
        output = "Agent stopped due to max iterations." if output is None else output
        self._say(f"{output}\n\n> Finished chain.")
        if self.memory:
            self.memory.save_context(input, {"output": output})
        return {**inputs, "output": output, **({"intermediate_steps": steps} if self.return_intermediate_steps else {})}
