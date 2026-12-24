"""langchain-litellm (stand-in): ChatLiteLLM, a LangChain chat model on top of litellm.completion (tool calling included)."""
import json

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage


class ChatLiteLLM(BaseChatModel):
    def __init__(self, model="gpt-3.5-turbo", temperature=None, max_tokens=None, **kw):
        self.model, self.temperature, self.max_tokens, self.model_kwargs = model, temperature, max_tokens, kw

    @property
    def model_name(self):
        return self.model

    def _chat(self, messages):
        import litellm
        r = litellm.completion(self.model, [m.to_openai() for m in messages], tools=self.tools, tool_choice=self.tool_choice, temperature=self.temperature,
                               max_tokens=self.max_tokens, **self.model_kwargs)
        msg = r.choices[0].message
        calls = [{"name": c["function"]["name"], "args": json.loads(c["function"].get("arguments") or "{}"), "id": c.get("id"), "type": "tool_call"}
                 for c in (msg.get("tool_calls") or [])]
        u = r.usage or {}
        return AIMessage(msg.get("content") or "", tool_calls=calls,
                         usage_metadata={"input_tokens": u.get("prompt_tokens", 0), "output_tokens": u.get("completion_tokens", 0), "total_tokens": u.get("total_tokens", 0)},
                         response_metadata={"model_name": r.model, "finish_reason": r.choices[0].finish_reason})

    def __repr__(self):
        return f"ChatLiteLLM(model={self.model!r})"


ChatLiteLLMRouter = ChatLiteLLM
