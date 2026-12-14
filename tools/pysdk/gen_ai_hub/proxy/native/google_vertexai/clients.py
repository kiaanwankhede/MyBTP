"""Gemini models of the generative AI hub through the Vertex AI route (models/<model>:generateContent).
Parts can be text, inline_data (base64 bytes with a MIME type) or file_data."""
import base64
import json

from _mybtp import Obj
from ...core.proxy_clients import get_proxy_client


class GoogleAPIError(Exception):
    def __init__(self, status, body):
        self.code = status
        err = (body or {}).get("error") if isinstance(body, dict) else None
        msg = err.get("message") if isinstance(err, dict) else json.dumps(body)[:500]
        super().__init__(f"{status} {msg}")


class Part:
    def __init__(self, d):
        self._d = d

    @staticmethod
    def from_text(text):
        return Part({"text": text})

    @staticmethod
    def from_data(data, mime_type):
        if isinstance(data, str):
            data = data.encode("utf-8")
        return Part({"inline_data": {"mime_type": mime_type, "data": base64.b64encode(bytes(data)).decode()}})

    @staticmethod
    def from_uri(uri, mime_type):
        return Part({"file_data": {"mime_type": mime_type, "file_uri": uri}})

    def to_dict(self):
        return self._d


class Content:
    def __init__(self, role="user", parts=None):
        self.role = role
        self.parts = parts or []

    def to_dict(self):
        return {"role": self.role, "parts": [_part(p) for p in self.parts]}


def _part(p):
    if isinstance(p, Part):
        return p.to_dict()
    if isinstance(p, str):
        return {"text": p}
    if isinstance(p, dict):
        d = dict(p)
        inl = d.get("inline_data") or d.get("inlineData")
        if inl and isinstance(inl.get("data"), (bytes, bytearray)):
            d["inline_data"] = {"mime_type": inl.get("mime_type") or inl.get("mimeType"), "data": base64.b64encode(bytes(inl["data"])).decode()}
            d.pop("inlineData", None)
        return d
    if hasattr(p, "to_dict"):
        return p.to_dict()
    raise TypeError(f"Unsupported part type: {type(p).__name__}")


def _contents(c):
    if isinstance(c, (str, Part)) or (isinstance(c, dict) and "role" not in c and "parts" not in c):
        return [{"role": "user", "parts": [_part(c)]}]
    if isinstance(c, Content):
        return [c.to_dict()]
    if isinstance(c, dict):
        return [{"role": c.get("role", "user"), "parts": [_part(p) for p in (c.get("parts") or [])]}]
    out, loose = [], []
    for x in c:
        if isinstance(x, Content):
            out.append(x.to_dict())
        elif isinstance(x, dict) and ("role" in x or "parts" in x):
            out.append({"role": x.get("role", "user"), "parts": [_part(p) for p in (x.get("parts") or [])]})
        else:
            loose.append(_part(x))
    if loose:
        out.append({"role": "user", "parts": loose})
    return out


class GenerationResponse(Obj):
    @property
    def text(self):
        try:
            return "".join(p.get("text", "") for p in self._raw["candidates"][0]["content"]["parts"])
        except (KeyError, IndexError):
            raise ValueError("Response has no text: the candidate was blocked or empty") from None

    def to_dict(self):
        return self._raw


class GenerativeModel:
    def __init__(self, model_name=None, deployment_id=None, model=None, config_name=None, config_id=None, proxy_client=None,
                 generation_config=None, system_instruction=None, safety_settings=None, tools=None, **kw):
        self.model_name = model_name or model
        self.proxy_client = proxy_client or get_proxy_client()
        self._d = self.proxy_client.select_deployment(model_name=self.model_name, deployment_id=deployment_id, config_name=config_name, config_id=config_id)
        self.generation_config = generation_config
        self.system_instruction = system_instruction

    def generate_content(self, contents, generation_config=None, safety_settings=None, tools=None, stream=False, **kw):
        body = {"contents": _contents(contents)}
        gc = generation_config or self.generation_config
        if gc:
            body["generation_config"] = gc if isinstance(gc, dict) else getattr(gc, "__dict__", {})
        if self.system_instruction:
            si = self.system_instruction
            body["system_instruction"] = {"parts": [_part(si)] if isinstance(si, (str, Part)) else [_part(p) for p in si]}
        model = self.model_name or ""
        st, js = self.proxy_client.post(self._d.url + f"/models/{model}:generateContent", body)
        if st >= 400:
            raise GoogleAPIError(st, js)
        return GenerationResponse(js)

    def start_chat(self, history=None):
        return _Chat(self, list(history or []))


class _Chat:
    def __init__(self, model, history):
        self.model = model
        self.history = history

    def send_message(self, content, **kw):
        self.history.append({"role": "user", "parts": [_part(p) for p in (content if isinstance(content, list) else [content])]})
        r = self.model.generate_content(self.history, **kw)
        self.history.append({"role": "model", "parts": [{"text": r.text}]})
        return r
