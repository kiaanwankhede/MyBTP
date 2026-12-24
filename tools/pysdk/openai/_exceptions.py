"""The errors of the openai package. A refused request is an APIStatusError: the class tells the HTTP status, code and message the reason."""


class OpenAIError(Exception):
    pass


class APIError(OpenAIError):
    def __init__(self, message, request=None, *, body=None):
        super().__init__(message)
        self.message, self.request, self.body = message, request, body
        detail = body if isinstance(body, dict) else {}
        self.code, self.param, self.type = detail.get("code"), detail.get("param"), detail.get("type")


class APIConnectionError(APIError):
    def __init__(self, *, message="Connection error.", request=None):
        super().__init__(message, request)


class APITimeoutError(APIConnectionError):
    def __init__(self, request=None):
        super().__init__(message="Request timed out.", request=request)


class APIStatusError(APIError):
    def __init__(self, message, *, response, body):
        super().__init__(message, body=body)
        self.response, self.status_code, self.request_id = response, response.status_code, response.headers.get("x-request-id")


class BadRequestError(APIStatusError):
    pass


class AuthenticationError(APIStatusError):
    pass


class PermissionDeniedError(APIStatusError):
    pass


class NotFoundError(APIStatusError):
    pass


class ConflictError(APIStatusError):
    pass


class UnprocessableEntityError(APIStatusError):
    pass


class RateLimitError(APIStatusError):
    pass


class InternalServerError(APIStatusError):
    pass


BY_STATUS = {400: BadRequestError, 401: AuthenticationError, 403: PermissionDeniedError, 404: NotFoundError, 409: ConflictError,
             422: UnprocessableEntityError, 429: RateLimitError}


def status_error(response):
    """The error for an answer with a status of 400 or more."""
    try:
        body = response.json()
    except ValueError:
        body = response.text
    kind = BY_STATUS.get(response.status_code, InternalServerError if response.status_code >= 500 else APIStatusError)
    detail = body.get("error", body) if isinstance(body, dict) else body
    return kind(f"Error code: {response.status_code} - {body}", response=response, body=detail)


class LengthFinishReasonError(OpenAIError):
    """The answer was cut at the token limit, so its JSON is not complete."""

    def __init__(self, *, completion):
        super().__init__(f"Could not parse response content as the length limit was reached - {completion.usage}")
        self.completion = completion


class ContentFilterFinishReasonError(OpenAIError):
    def __init__(self):
        super().__init__("Could not parse response content as the request was rejected by the content filter")
