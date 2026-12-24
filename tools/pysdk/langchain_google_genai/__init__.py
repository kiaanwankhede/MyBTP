"""langchain-google-genai (practice build): ChatGoogleGenerativeAI and GoogleGenerativeAIEmbeddings on a Client of Google's Gen AI
SDK; gen_ai_hub.proxy.langchain brings the one that reaches SAP AI Core."""
import base64
import json
import uuid

from google.genai import types
from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, AIMessageChunk
from langchain_core.utils.function_calling import convert_to_json_schema

__version__ = "4.4.4"

SETTINGS = ("temperature", "top_p", "top_k", "max_output_tokens", "seed", "presence_penalty", "frequency_penalty", "response_mime_type",
            "response_schema", "response_modalities")


def _parts(content):
    out = []
    for b in [content] if isinstance(content, str) else content:
        if isinstance(b, str) or b.get("type") == "text":
            out.append(types.Part(text=b if isinstance(b, str) else b["text"]))
            continue
        url = b.get("image_url")
        url = url.get("url") if isinstance(url, dict) else url
        if url and url.startswith("data:"):
            head, data = url[5:].split(",", 1)
            out.append(types.Part.from_bytes(data=base64.b64decode(data), mime_type=head.split(";")[0]))
        elif url:
            out.append(types.Part.from_uri(file_uri=url, mime_type="image/png"))
        elif b.get("type") in ("image", "audio", "video", "file", "media"):
            data = b.get("base64") or b.get("data")
            out.append(types.Part.from_bytes(data=base64.b64decode(data) if isinstance(data, str) else data, mime_type=b["mime_type"]))
    return out


def _contents(messages):
    """The conversation as Content objects: ai messages are of the role model, tool results are function responses."""
    out, names = [], {}
    for m in messages:
        if m.type == "system":
            continue
        role, parts = "model" if m.type == "ai" else "user", []
        if m.type == "tool":
            parts = [types.Part.from_function_response(name=m.name or names.get(m.tool_call_id, "tool"), response={"result": m.text})]
        elif m.type == "ai":
            names.update({t["id"]: t["name"] for t in m.tool_calls})
            parts = ([types.Part(text=m.text)] if m.text else []) + [types.Part.from_function_call(name=t["name"], args=t["args"]) for t in m.tool_calls]
        else:
            parts = _parts(m.content)
        if out and out[-1].role == role:
            out[-1].parts += parts
        else:
            out.append(types.Content(role=role, parts=parts))
    return out


def _usage(u):
    """The tokens in the words of LangChain. The thoughts count as output."""
    thought, made = u.thoughts_token_count or 0, u.candidates_token_count or 0
    return {"input_tokens": u.prompt_token_count or 0, "output_tokens": made + thought, "total_tokens": u.total_token_count or 0,
            "input_token_details": {"cache_read": 0}, "output_token_details": {"reasoning": thought}}


class ChatGoogleGenerativeAI(BaseChatModel):
    def __init__(self, model=None, client=None, stop=None, max_tokens=None, include_thoughts=None, thinking_budget=None, thinking_level=None, **kw):
        self.model, self.client, self.stop, self.model_kwargs = model, client, stop, {}
        for k in SETTINGS:
            setattr(self, k, kw.get(k))
        self.max_output_tokens = max_tokens if max_tokens is not None else self.max_output_tokens
        thinking = {"include_thoughts": include_thoughts, "thinking_budget": thinking_budget, "thinking_level": thinking_level}
        self.thinking = {k: v for k, v in thinking.items() if v is not None}

    def _with_schema(self, schema, method=None, strict=None):
        return self.bind(response_mime_type="application/json", response_schema=convert_to_json_schema(schema)[2])

    def _config(self, messages):
        settings = {k: getattr(self, k) for k in SETTINGS if getattr(self, k) is not None}
        config = types.GenerateContentConfig(**{**settings, **self.model_kwargs}, stop_sequences=self.stop)
        system = "\n".join(m.text for m in messages if m.type == "system")
        if system:
            config.system_instruction = system
        if self.thinking:
            config.thinking_config = types.ThinkingConfig(**self.thinking)
        if self.tools:
            declared = [{"name": f["name"], "description": f.get("description", ""), "parameters_json_schema": f["parameters"]} for f in (t["function"] for t in self.tools)]
            config.tools = [types.Tool(function_declarations=[types.FunctionDeclaration(**d) for d in declared])]
            if self.tool_choice:
                one = isinstance(self.tool_choice, dict)
                mode = "ANY" if one or self.tool_choice == "required" else "NONE"
                names = [self.tool_choice["function"]["name"]] if one else None
                config.tool_config = types.ToolConfig(function_calling_config=types.FunctionCallingConfig(mode=mode, allowed_function_names=names))
        return config

    def _request(self, messages):
        if self.client is None:
            raise ValueError("API key required for Gemini Developer API. Provide api_key parameter or set GOOGLE_API_KEY/GEMINI_API_KEY environment variable.")
        return {"model": self.model, "contents": _contents(messages), "config": self._config(messages)}

    @staticmethod
    def _read(r):
        """Content, tool calls and metadata of an answer or of a piece of it."""
        thoughts = [{"type": "thinking", "thinking": p.text} for p in (r.parts or []) if p.thought]
        content = thoughts + ([{"type": "text", "text": r.text}] if r.text else []) if thoughts else r.text or ""
        calls = [{"name": c.name, "args": c.args or {}, "id": str(uuid.uuid4())} for c in (r.function_calls or [])]
        first = (r.candidates or [None])[0]
        reason = first and first.finish_reason
        about = {"finish_reason": getattr(reason, "value", reason), "model_name": r.model_version, "safety_ratings": []} if reason else {}
        return content, calls, {**about, "model_provider": "google_genai"}

    def _chat(self, messages):
        r = self.client.models.generate_content(**self._request(messages))
        content, calls, about = self._read(r)
        return AIMessage(content, tool_calls=calls, usage_metadata=_usage(r.usage_metadata), response_metadata=about)

    def _pieces(self, messages):
        for r in self.client.models.generate_content_stream(**self._request(messages)):
            content, calls, about = self._read(r)
            pieces = [{"name": c["name"], "args": json.dumps(c["args"]), "id": c["id"], "index": i} for i, c in enumerate(calls)]
            yield AIMessageChunk(content, tool_call_chunks=pieces, response_metadata=about, usage_metadata=_usage(r.usage_metadata) if about.get("finish_reason") and r.usage_metadata else None)

    def __repr__(self):
        return f"{type(self).__name__}(model={self.model!r})"


class GoogleGenerativeAIEmbeddings(Embeddings):
    def __init__(self, model=None, client=None, task_type=None, output_dimensionality=None, **kw):
        self.model, self.client, self.task_type, self.output_dimensionality = model, client, task_type, output_dimensionality

    def _embed(self, texts, task):
        config = types.EmbedContentConfig(task_type=self.task_type or task, output_dimensionality=self.output_dimensionality)
        return [e.values for e in self.client.models.embed_content(model=self.model, contents=texts, config=config).embeddings]

    def embed_documents(self, texts):
        return self._embed(list(texts), "RETRIEVAL_DOCUMENT")

    def embed_query(self, text):
        return self._embed([text], "RETRIEVAL_QUERY")[0]
