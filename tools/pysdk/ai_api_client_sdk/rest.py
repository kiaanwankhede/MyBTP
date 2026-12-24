"""REST client of the AI API: bearer token from the token URL of the service key, AI-Resource-Group header."""
import base64
import json
from urllib.parse import urlencode, urlparse

import _mybtp
from .exception import (AIAPIAuthenticatorException, AIAPIAuthorizationException, AIAPIInvalidRequestException,
                        AIAPINotFoundException, AIAPIPreconditionFailedException, AIAPIRequestException, AIAPIServerException)


def norm_base(u):
    u = (u or "").rstrip("/")
    if u.endswith("/v2/lm"):
        u = u[:-3]
    if not u.endswith("/v2"):
        u += "/v2"
    return u


def norm_auth(u):
    u = (u or "").rstrip("/")
    return u if u.endswith("/oauth/token") else u + "/oauth/token"


class RestClient:
    def __init__(self, base_url, auth_url=None, client_id=None, client_secret=None, token_creator=None, resource_group=None):
        if not base_url:
            raise ValueError("base_url is required: the AI_API_URL of your service key followed by /v2")
        self.base_url = norm_base(base_url)
        self.auth_url = norm_auth(auth_url) if auth_url else None
        self.client_id, self.client_secret = client_id, client_secret
        self.token_creator = token_creator
        self.resource_group = resource_group
        self.resource_group_header = "AI-Resource-Group"
        self._token = None

    def get_token(self):
        if self.token_creator:
            t = self.token_creator()
            return t if str(t).lower().startswith("bearer ") else "Bearer " + str(t)
        if self._token:
            return self._token
        if not (self.auth_url and self.client_id and self.client_secret):
            raise AIAPIAuthenticatorException("Could not retrieve Authorization token", "auth_url, client_id and client_secret are required")
        basic = base64.b64encode(f"{self.client_id}:{self.client_secret}".encode()).decode()
        r = _mybtp.http("POST", self.auth_url, {"Authorization": "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded"},
                        "grant_type=client_credentials", via="python-sdk")
        if r["status"] == 0:
            host = urlparse(self.auth_url).hostname
            raise AIAPIAuthenticatorException("Could not retrieve Authorization token",
                                              f"HTTPSConnectionPool(host='{host}', port=443): Failed to resolve '{host}'")
        if r["status"] != 200:
            raise AIAPIAuthenticatorException("Could not retrieve Authorization token", r.get("text", ""), r["status"])
        self._token = "Bearer " + json.loads(r["text"])["access_token"]
        return self._token

    def request(self, method, path, body=None, params=None, resource_group=None, headers=None, with_headers=False):
        """The JSON of the answer (or its text). with_headers=True: the headers of the answer, too."""
        url = self.base_url + path
        if params:
            params = {k: (",".join(v) if isinstance(v, (list, tuple)) else v) for k, v in params.items() if v is not None}
            if params:
                url += "?" + urlencode(params)
        h = {**(headers or {}), "Authorization": self.get_token()}
        rg = resource_group or self.resource_group
        if rg:
            h["AI-Resource-Group"] = rg
        data = None
        if isinstance(body, str):  # a file, for example YAML
            h["Content-Type"] = "application/yaml"
            data = body
        elif body is not None:
            h["Content-Type"] = "application/json"
            data = json.dumps(body)
        r = _mybtp.http(method, url, h, data, via="python-sdk")
        st = r["status"]
        if st == 0:
            raise AIAPIRequestException(f"Failed to {method.lower()} {path}", r.get("error") or "host not found")
        try:
            js = json.loads(r["text"]) if r.get("text") else {}
        except ValueError:
            js = r["text"]
        if st == 401 and self._token:
            self._token = None
        if st >= 400:
            msg = (js.get("error", {}) or {}).get("message") if isinstance(js, dict) and isinstance(js.get("error"), dict) else (js.get("message") if isinstance(js, dict) else str(js))
            msg = msg or (js.get("error") if isinstance(js, dict) else str(js))
            cls = {400: AIAPIInvalidRequestException, 401: AIAPIAuthorizationException, 403: AIAPIAuthorizationException,
                   404: AIAPINotFoundException, 412: AIAPIPreconditionFailedException}.get(st, AIAPIServerException)
            raise cls(f"Failed to {method.lower()} {path}", str(msg), st)
        return (js, r.get("headers") or {}) if with_headers else js

    # SAP's tutorials call custom routes of a deployment: ai_core_client.rest_client.post(path="/inference/deployments/<id>/v1/predict", body=..., resource_group=...)
    def post(self, path, body=None, params=None, resource_group=None):
        return self.request("POST", path, body, params=params, resource_group=resource_group)

    def get(self, path, params=None, resource_group=None):
        return self.request("GET", path, None, params=params, resource_group=resource_group)

    def patch(self, path, body=None, resource_group=None):
        return self.request("PATCH", path, body, resource_group=resource_group)

    def delete(self, path, resource_group=None):
        return self.request("DELETE", path, None, resource_group=resource_group)

