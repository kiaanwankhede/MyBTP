"""LiteLLM (stand-in): completion() for the provider "sap", which calls the orchestration service of SAP AI Core's
generative AI hub (POST <orchestration deployment>/v2/completion). Credentials come from AICORE_AUTH_URL, AICORE_CLIENT_ID,
AICORE_CLIENT_SECRET, AICORE_BASE_URL and AICORE_RESOURCE_GROUP (or AICORE_SERVICE_KEY), like LiteLLM's SAP provider."""
import json
import os

__version__ = "1.80.0"
drop_params = False


class APIError(Exception):
    def __init__(self, message, status_code=500, llm_provider="sap", model=None):
        super().__init__(message)
        self.message, self.status_code, self.llm_provider, self.model = message, status_code, llm_provider, model


class BadRequestError(APIError):
    pass


class AuthenticationError(APIError):
    pass


def _cfg():
    sk = {}
    if os.environ.get("AICORE_SERVICE_KEY"):
        try:
            sk = json.loads(os.environ["AICORE_SERVICE_KEY"])
        except ValueError:
            sk = {}
    c = {"auth": os.environ.get("AICORE_AUTH_URL") or sk.get("url"), "id": os.environ.get("AICORE_CLIENT_ID") or sk.get("clientid"),
         "secret": os.environ.get("AICORE_CLIENT_SECRET") or sk.get("clientsecret"), "base": os.environ.get("AICORE_BASE_URL") or (sk.get("serviceurls") or {}).get("AI_API_URL"),
         "rg": os.environ.get("AICORE_RESOURCE_GROUP") or "default"}
    miss = [n for n, k in (("AICORE_AUTH_URL", "auth"), ("AICORE_CLIENT_ID", "id"), ("AICORE_CLIENT_SECRET", "secret"), ("AICORE_BASE_URL", "base")) if not c[k]]
    if miss:
        raise AuthenticationError("litellm.AuthenticationError: SapException - missing " + ", ".join(miss), 401)
    c["auth"] = c["auth"].rstrip("/") + ("" if c["auth"].rstrip("/").endswith("/oauth/token") else "/oauth/token")
    c["base"] = c["base"].rstrip("/")
    if c["base"].endswith("/v2"):
        c["base"] = c["base"][:-3]
    return c


def _http(method, url, headers, body=None):
    import _mybtp
    r = _mybtp.http(method, url, headers, body, via="python-sdk")
    if r["status"] == 0:
        raise APIError(f"litellm.APIConnectionError: SapException - {r.get('error') or 'host not found'}", 0)
    try:
        js = json.loads(r["text"]) if r.get("text") else {}
    except ValueError:
        js = {"text": r["text"]}
    return r["status"], js


def _orchestration(c):
    from urllib.parse import quote
    st, tok = _http("POST", c["auth"], {"Content-Type": "application/x-www-form-urlencoded"}, f"grant_type=client_credentials&client_id={quote(c['id'])}&client_secret={quote(c['secret'])}")
    if st != 200:
        raise AuthenticationError(f"litellm.AuthenticationError: SapException - token request failed ({st})", st)
    h = {"Authorization": "Bearer " + tok["access_token"], "AI-Resource-Group": c["rg"], "Content-Type": "application/json"}
    st, js = _http("GET", c["base"] + "/v2/lm/deployments?scenarioId=orchestration&status=RUNNING", h)
    deps = sorted([d for d in (js.get("resources") or []) if d.get("deploymentUrl") and d.get("scenarioId", "orchestration") == "orchestration" and d.get("status", "RUNNING") == "RUNNING"], key=lambda d: d.get("createdAt") or "")
    if not deps:
        raise APIError(f"litellm.APIError: SapException - no RUNNING orchestration deployment in resource group {c['rg']}", 404)
    return deps[-1]["deploymentUrl"], h


class _Obj(dict):
    __getattr__ = dict.get


def completion(model, messages, tools=None, temperature=None, max_tokens=None, tool_choice=None, **kw):
    provider, _, name = model.partition("/")
    if provider != "sap" or not name:
        raise BadRequestError(f"litellm.BadRequestError: LLM Provider NOT provided. You passed model={model}. In MyBTP use the provider sap, e.g. sap/gpt-5.4", 400)
    url, h = _orchestration(_cfg())
    params = {}
    if temperature is not None:
        params["temperature"] = temperature
    if max_tokens is not None:
        params["max_tokens"] = max_tokens
    prompt = {"template": messages}
    if tools:
        prompt["tools"] = tools
    body = {"config": {"modules": {"prompt_templating": {"prompt": prompt, "model": {"name": name, "params": params}}}}}
    st, js = _http("POST", url.rstrip("/") + "/v2/completion", h, json.dumps(body))
    if st >= 400:
        e = js.get("error") or js
        raise APIError(f"litellm.APIError: SapException - {e.get('message') if isinstance(e, dict) else e}", st, model=model)
    fr = js.get("final_result") or {}
    return _Obj(id=fr.get("id") or js.get("request_id"), model=name, choices=[_Obj(index=c.get("index", 0), finish_reason=c.get("finish_reason"), message=_Obj(c.get("message") or {})) for c in fr.get("choices") or []],
                usage=_Obj(fr.get("usage") or {}))
