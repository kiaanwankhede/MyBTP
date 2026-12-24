class APIError(Exception):
    def __init__(self, code, response_json, response=None):
        error = response_json.get("error") if isinstance(response_json, dict) else None
        error = error if isinstance(error, dict) else (response_json if isinstance(response_json, dict) else {})
        self.code = error.get("code") or code
        self.status = error.get("status")
        self.message = error.get("message")
        self.details, self.response = response_json, response
        super().__init__(f"{self.code} {self.status}. {self.details}")


class ClientError(APIError):
    """The request was refused (4xx)."""


class ServerError(APIError):
    """The service failed (5xx)."""
