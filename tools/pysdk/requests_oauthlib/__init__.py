"""requests_oauthlib (MyBTP practice build): a requests session that gets a token and sends it with every call."""
import requests
from oauthlib.oauth2 import InsecureTransportError, WebApplicationClient, is_secure_transport

__version__ = "1.3.1"


class OAuth2Session(requests.Session):
    def __init__(self, client_id=None, client=None, auto_refresh_url=None, auto_refresh_kwargs=None, scope=None,
                 redirect_uri=None, token=None, state=None, token_updater=None, **kwargs):
        super().__init__()
        self._client = client or WebApplicationClient(client_id, token=token)
        self.scope, self.redirect_uri, self.auto_refresh_url = scope, redirect_uri, auto_refresh_url
        self._token = {}
        if token:
            self.token = token

    @property
    def client_id(self):
        return self._client.client_id

    @property
    def token(self):
        return self._token

    @token.setter
    def token(self, value):
        self._token = value
        self._client.token = value
        self._client.populate_token_attributes(value)

    @property
    def access_token(self):
        return self._client.access_token

    @property
    def authorized(self):
        return bool(self.access_token)

    def fetch_token(self, token_url, code=None, authorization_response=None, body="", auth=None, username=None,
                    password=None, method="POST", timeout=None, headers=None, verify=None, proxies=None,
                    include_client_id=None, client_secret=None, client_id=None, **kwargs):
        if not is_secure_transport(token_url):
            raise InsecureTransportError()
        if auth is None and (client_id or client_secret):
            auth = requests.HTTPBasicAuth(client_id or self.client_id, client_secret or "")
        body = self._client.prepare_request_body(body=body, scope=self.scope, include_client_id=bool(include_client_id), **kwargs)
        head = headers or {"Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"}
        r = requests.Session.request(self, method, token_url, headers=head, auth=auth, data=body)
        self._token = self._client.parse_request_body_response(r.text, scope=self.scope)
        return self._token

    def request(self, method, url, data=None, headers=None, withhold_token=False, client_id=None, client_secret=None, **kwargs):
        if not is_secure_transport(url):
            raise InsecureTransportError()
        if self._token and not withhold_token:
            url, headers, data = self._client.add_token(url, http_method=method, body=data, headers=headers)
        return super().request(method, url, headers=headers, data=data, **kwargs)
