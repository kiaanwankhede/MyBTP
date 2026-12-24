"""RunnableWithMessageHistory: a chain that remembers the conversation. The session in the configuration tells which one."""
from ..messages import AIMessage, BaseMessage, convert
from . import Runnable, coerce
from .config import merge_configs
from .utils import ConfigurableFieldSpec


class RunnableWithMessageHistory(Runnable):
    """get_session_history(session_id) gives the place of the messages, for example an InMemoryChatMessageHistory.

    input_messages_key: the key of the new message in the input. history_messages_key: the variable of the prompt for the older
    messages (without it they stand in front of the new one). output_messages_key: the key of the answer in the output."""

    def __init__(self, runnable, get_session_history, *, input_messages_key=None, output_messages_key=None, history_messages_key=None,
                 history_factory_config=None, config=None):
        self.runnable, self.get_session_history = coerce(runnable), get_session_history
        self.input_messages_key, self.output_messages_key, self.history_messages_key = input_messages_key, output_messages_key, history_messages_key
        self.history_factory_config = list(history_factory_config or [ConfigurableFieldSpec("session_id", str, "Session ID", "Unique identifier for a session.", "")])
        self.config, self.streams = dict(config or {}), True

    def _history(self, config):
        given, names = config.get("configurable") or {}, [f.id for f in self.history_factory_config]
        missing = [n for n in names if n not in given]
        if missing:
            example = {"configurable": {n: "[your-value-here]" for n in names}}
            raise ValueError(f"Missing keys {sorted(missing)} in config['configurable'] Expected keys are {sorted(names)}. When using via .invoke() or "
                             f".stream(), pass in a config; e.g., chain.invoke({self._example()}, {example})")
        if len(names) == 1:
            return self.get_session_history(given[names[0]])
        return self.get_session_history(**{n: given[n] for n in names})

    def _example(self):
        return {self.input_messages_key: "foo"} if self.input_messages_key else "'foo'"

    @staticmethod
    def _messages(value, kind=None):
        if isinstance(value, dict) and "output" in value and kind is AIMessage:
            value = value["output"]
        if isinstance(value, str):
            return [(kind or convert)(value)]
        if isinstance(value, BaseMessage):
            return [value]
        if isinstance(value, (list, tuple)):
            return [convert(m) for m in value]
        raise ValueError(f"Expected str, BaseMessage, list[BaseMessage], or tuple[BaseMessage]. Got {value!r}.")

    def _before(self, input, config):
        """The place of the messages, the new ones, and the input of the chain with the older ones."""
        config = merge_configs(self.config, config)
        history = self._history(config)
        asked = input
        if isinstance(input, dict):
            key = self.input_messages_key or (next(iter(input)) if len(input) == 1 else "input")
            asked = input[key]
        new, old = self._messages(asked), list(history.messages)
        if self.history_messages_key:
            input = {**input, self.history_messages_key: old}
        elif isinstance(input, dict):
            input = {**input, key: old + new}
        else:
            input = old + new
        return history, new, input, config

    def _after(self, history, new, output):
        if isinstance(output, dict):
            output = output[self.output_messages_key or (next(iter(output)) if len(output) == 1 else "output")]
        history.add_messages(new + self._messages(output, AIMessage))

    def invoke(self, input, config=None, **kw):
        history, new, input, config = self._before(input, config)
        output = self.runnable.invoke(input, config, **kw)
        self._after(history, new, output)
        return output

    async def ainvoke(self, input, config=None, **kw):
        history, new, input, config = self._before(input, config)
        output = await self.runnable.ainvoke(input, config, **kw)
        self._after(history, new, output)
        return output

    def stream(self, input, config=None, **kw):
        history, new, input, config = self._before(input, config)
        whole = None
        for piece in self.runnable.stream(input, config, **kw):
            whole = piece if whole is None else whole + piece
            yield piece
        self._after(history, new, AIMessage(whole.content) if isinstance(whole, BaseMessage) else whole)
