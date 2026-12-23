"""What requests_oauthlib and SAP's libraries need of oauthlib.oauth2: clients that hold a token, and the errors."""
import json
import time


class OAuth2Error(Exception):
    error = None
    status_code = 400
    description = ""

    def __init__(self, description=None, uri=None, state=None, status_code=None, request=None):
        if description is not None:
            self.description = description
        self.uri, self.state = uri, state
        if status_code:
            self.status_code = status_code
        super().__init__(f"({self.error}) {self.description}")


class TokenExpiredError(OAuth2Error):
    error = "token_expired"


class MissingTokenError(OAuth2Error):
    error = "missing_token"


class InsecureTransportError(OAuth2Error):
    error = "insecure_transport"
    description = "OAuth 2 MUST utilize https."


class InvalidClientError(OAuth2Error):
    error = "invalid_client"
    status_code = 401


class InvalidGrantError(OAuth2Error):
    error = "invalid_grant"


class UnauthorizedClientError(OAuth2Error):
    error = "unauthorized_client"


class UnsupportedGrantTypeError(OAuth2Error):
    error = "unsupported_grant_type"


class CustomOAuth2Error(OAuth2Error):
    """An error code that the standard does not know."""

    def __init__(self, error, *args, **kwargs):
        self.error = error
        super().__init__(*args, **kwargs)


KNOWN = (InvalidClientError, InvalidGrantError, UnauthorizedClientError, UnsupportedGrantTypeError)


def is_secure_transport(uri):
    return uri.lower().startswith("https://")


class Client:
    def __init__(self, client_id, token_type="Bearer", access_token=None, token=None, scope=None, **kwargs):
        self.client_id, self.token_type, self.scope = client_id, token_type, scope
        self.token = token or {}
        self.access_token = access_token
        self.expires_at = None
        if self.token:
            self.populate_token_attributes(self.token)

    def populate_token_attributes(self, token):
        self.access_token = token.get("access_token", self.access_token)
        self.token_type = token.get("token_type", self.token_type)
        if token.get("expires_in"):
            self.expires_at = time.time() + int(token["expires_in"])
        if token.get("expires_at"):
            self.expires_at = float(token["expires_at"])

    def parse_request_body_response(self, body, scope=None, **kwargs):
        try:
            params = json.loads(body)
        except ValueError:
            params = {}
        if params.get("error"):
            text = {"description": params.get("error_description"), "uri": params.get("error_uri")}
            for kind in KNOWN:
                if kind.error == params["error"]:
                    raise kind(**text)
            raise CustomOAuth2Error(params["error"], **text)
        if not params.get("access_token"):
            raise MissingTokenError(description="Missing access token parameter.")
        if params.get("expires_in"):
            params["expires_at"] = time.time() + int(params["expires_in"])
        self.token = params
        self.populate_token_attributes(params)
        return params

    def add_token(self, uri, http_method="GET", body=None, headers=None, **kwargs):
        if not is_secure_transport(uri):
            raise InsecureTransportError()
        if not self.access_token:
            raise ValueError("Missing access token.")
        if self.expires_at and self.expires_at < time.time():
            raise TokenExpiredError()
        headers = dict(headers or {})
        headers["Authorization"] = "Bearer " + self.access_token
        return uri, headers, body


class WebApplicationClient(Client):
    grant_type = "authorization_code"


class LegacyApplicationClient(Client):
    grant_type = "password"


class BackendApplicationClient(Client):
    """An application that signs in with its own ID and secret, without a user."""
    grant_type = "client_credentials"

    def prepare_request_body(self, body="", scope=None, include_client_id=False, **kwargs):
        from urllib.parse import urlencode
        q = [("grant_type", self.grant_type)] + ([("client_id", self.client_id)] if include_client_id else [])
        q += [("scope", scope)] if scope else []
        q += [(k, v) for k, v in kwargs.items() if v is not None]
        return (body + "&" if body else "") + urlencode(q)
