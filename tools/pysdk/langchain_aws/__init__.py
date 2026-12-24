"""langchain-aws (practice build): ChatBedrock (Claude in its own Messages format, the other models with Converse),
ChatBedrockConverse (Converse for every model) and BedrockEmbeddings. They need a client with the calls of boto3's bedrock-runtime
client; gen_ai_hub.proxy.langchain brings the one that reaches SAP AI Core."""
import base64
import json

from botocore.exceptions import NoCredentialsError
from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.utils.function_calling import convert_to_json_schema

__version__ = "1.10.0"


def _blocks(content):
    """The content of a message as a list of blocks."""
    return [{"type": "text", "text": c} if isinstance(c, str) else c for c in ([content] if isinstance(content, str) else content)]


def _image(block):
    """(media type, base64 text) of a picture: image_url with a data URL, or image with base64 data."""
    url = block.get("image_url")
    url = url.get("url") if isinstance(url, dict) else url
    if url:
        if not url.startswith("data:"):
            raise ValueError("Bedrock takes pictures as data URLs (data:image/png;base64,...), not as links.")
        head, data = url[5:].split(",", 1)
        return head.split(";")[0], data
    source = block.get("source") or {}
    return (block.get("mime_type") or source.get("media_type") or "image/png"), (block.get("base64") or block.get("data") or source.get("data"))


def _turns(messages, human, ai, tool):
    """The messages of the conversation without system messages; neighbours of one role become one turn, as Bedrock wants it."""
    out = []
    for m in messages:
        if m.type == "system":
            continue
        role = "assistant" if m.type == "ai" else "user"
        blocks = tool(m) if m.type == "tool" else ai(m) if m.type == "ai" else [human(b) for b in _blocks(m.content)]
        if out and out[-1]["role"] == role:
            out[-1]["content"] += blocks
        else:
            out.append({"role": role, "content": blocks})
    return out


def _answer(blocks, calls, usage, stop, model):
    """An AIMessage: plain text, or the list of blocks when the model shows its thoughts."""
    content = "".join(b["text"] for b in blocks) if all(b["type"] == "text" for b in blocks) else blocks
    given, made = usage.get("input_tokens", 0), usage.get("output_tokens", 0)
    return AIMessage(content, tool_calls=calls, usage_metadata={"input_tokens": given, "output_tokens": made, "total_tokens": given + made},
                     response_metadata={"model_name": model, "stop_reason": stop})


class _Bedrock(BaseChatModel):
    model_id = None
    client = None

    def _ready(self):
        if self.client is None:
            raise NoCredentialsError()
        return self.client

    def _with_schema(self, schema, method=None, strict=None):
        name, _, _ = convert_to_json_schema(schema)
        return self.bind_tools([schema], tool_choice=name)

    def __repr__(self):
        return f"{type(self).__name__}(model_id={self.model_id!r})"


class ChatBedrockConverse(_Bedrock):
    def __init__(self, model_id=None, model=None, client=None, system=None, temperature=None, max_tokens=None, top_p=None, stop_sequences=None,
                 stop=None, additional_model_request_fields=None, **kw):
        self.model_id, self.client, self.system = model_id or model, client, system
        self.temperature, self.max_tokens, self.top_p = temperature, max_tokens, top_p
        self.stop_sequences = stop_sequences or stop
        self.additional_model_request_fields = additional_model_request_fields

    @staticmethod
    def _human(b):
        if b.get("type") == "text":
            return {"text": b["text"]}
        kind, data = _image(b)
        return {"image": {"format": kind.split("/")[-1], "source": {"bytes": base64.b64decode(data)}}}

    @staticmethod
    def _ai(m):
        out = []
        for b in _blocks(m.content):
            if b.get("type") == "text" and b["text"]:
                out.append({"text": b["text"]})
            elif b.get("type") == "reasoning_content":
                out.append({"reasoningContent": {"reasoningText": b["reasoning_content"]}})
        return out + [{"toolUse": {"toolUseId": t["id"], "name": t["name"], "input": t["args"]}} for t in m.tool_calls]

    @staticmethod
    def _tool(m):
        return [{"toolResult": {"toolUseId": m.tool_call_id, "content": [{"text": m.text}]}}]

    def _chat(self, messages):
        body = {"messages": _turns(messages, self._human, self._ai, self._tool)}
        system = list(self.system or []) + [m.text for m in messages if m.type == "system"]
        if system:
            body["system"] = [{"text": s} for s in system]
        config = {"maxTokens": self.max_tokens, "temperature": self.temperature, "topP": self.top_p, "stopSequences": self.stop_sequences}
        config = {k: v for k, v in config.items() if v is not None}
        if config:
            body["inferenceConfig"] = config
        if self.additional_model_request_fields:
            body["additionalModelRequestFields"] = self.additional_model_request_fields
        if self.tools and self.tool_choice != "none":
            specs = [{"toolSpec": {"name": f["name"], "description": f.get("description") or f["name"], "inputSchema": {"json": f["parameters"]}}}
                     for f in (t["function"] for t in self.tools)]
            body["toolConfig"] = {"tools": specs}
            if self.tool_choice:
                choice = {"any": {}} if self.tool_choice == "required" else {"tool": {"name": self.tool_choice["function"]["name"]}}
                body["toolConfig"]["toolChoice"] = choice
        js = self._ready().converse(**body)
        blocks, calls = [], []
        for b in js["output"]["message"]["content"]:
            if "text" in b:
                blocks.append({"type": "text", "text": b["text"]})
            elif "reasoningContent" in b:
                blocks.append({"type": "reasoning_content", "reasoning_content": b["reasoningContent"]["reasoningText"]})
            elif "toolUse" in b:
                calls.append({"name": b["toolUse"]["name"], "args": b["toolUse"]["input"], "id": b["toolUse"]["toolUseId"], "type": "tool_call"})
        usage = {"input_tokens": js["usage"]["inputTokens"], "output_tokens": js["usage"]["outputTokens"]}
        return _answer(blocks, calls, usage, js["stopReason"], self.model_id)


class ChatBedrock(_Bedrock):
    def __init__(self, model_id=None, model=None, client=None, provider=None, temperature=None, max_tokens=None, stop_sequences=None,
                 stop=None, model_kwargs=None, beta_use_converse_api=None, **kw):
        self.model_id, self.client = model_id or model, client
        self.provider = provider or str(self.model_id or "").split("--")[0].split(".")[0]
        self.temperature, self.max_tokens, self.stop_sequences = temperature, max_tokens, stop_sequences or stop
        self.model_kwargs, self.beta_use_converse_api = dict(model_kwargs or {}), beta_use_converse_api

    @staticmethod
    def _human(b):
        if b.get("type") == "text":
            return {"type": "text", "text": b["text"]}
        if b.get("type") not in ("image_url", "image"):
            return b
        kind, data = _image(b)
        return {"type": "image", "source": {"type": "base64", "media_type": kind, "data": data}}

    @staticmethod
    def _ai(m):
        said = [b for b in _blocks(m.content) if b.get("type") in ("thinking", "redacted_thinking") or b.get("text")]
        return said + [{"type": "tool_use", "id": t["id"], "name": t["name"], "input": t["args"]} for t in m.tool_calls]

    @staticmethod
    def _tool(m):
        return [{"type": "tool_result", "tool_use_id": m.tool_call_id, "content": m.text}]

    def _converse(self, messages):
        extra = dict(self.model_kwargs)
        top_p = extra.pop("top_p", None)
        model = ChatBedrockConverse(self.model_id, client=self.client, temperature=self.temperature, max_tokens=self.max_tokens, top_p=top_p,
                                    stop_sequences=self.stop_sequences, additional_model_request_fields=extra or None)
        model.tools, model.tool_choice = self.tools, self.tool_choice
        return model._chat(messages)

    def _chat(self, messages):
        if self.provider != "anthropic" or self.beta_use_converse_api:
            return self._converse(messages)
        body = {"anthropic_version": "bedrock-2023-05-31", "max_tokens": self.max_tokens or 1024,
                "messages": _turns(messages, self._human, self._ai, self._tool), **self.model_kwargs}
        system = "\n".join(m.text for m in messages if m.type == "system")
        for k, v in {"system": system or None, "temperature": self.temperature, "stop_sequences": self.stop_sequences}.items():
            if v is not None:
                body[k] = v
        if self.tools:
            body["tools"] = [{"name": f["name"], "description": f.get("description", ""), "input_schema": f["parameters"]} for f in (t["function"] for t in self.tools)]
            if isinstance(self.tool_choice, dict):
                body["tool_choice"] = {"type": "tool", "name": self.tool_choice["function"]["name"]}
            elif self.tool_choice:
                body["tool_choice"] = {"type": {"required": "any"}.get(self.tool_choice, self.tool_choice)}
        js = json.loads(self._ready().invoke_model(body=json.dumps(body))["body"].read())
        blocks = [b for b in js["content"] if b["type"] != "tool_use"]
        calls = [{"name": b["name"], "args": b["input"], "id": b["id"], "type": "tool_call"} for b in js["content"] if b["type"] == "tool_use"]
        return _answer(blocks, calls, js["usage"], js["stop_reason"], self.model_id)


class BedrockEmbeddings(Embeddings):
    def __init__(self, model_id=None, client=None, model_kwargs=None, normalize=False, **kw):
        self.model_id, self.client, self.model_kwargs = model_id, client, dict(model_kwargs or {})

    def embed_query(self, text):
        if self.client is None:
            raise NoCredentialsError()
        response = self.client.invoke_model(body=json.dumps({"inputText": text, **self.model_kwargs}))
        return json.loads(response["body"].read())["embedding"]

    def embed_documents(self, texts):
        return [self.embed_query(t) for t in texts]
