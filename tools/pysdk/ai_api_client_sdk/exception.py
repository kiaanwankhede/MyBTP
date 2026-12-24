class AIAPIBaseException(Exception):
    def __init__(self, description="", error_message="", status_code=None, error_code=None, details=None):
        self.description = description
        self.error_message = error_message
        self.status_code = status_code
        self.error_code = error_code
        self.details = details
        super().__init__(f"{description}: {error_message}" if error_message else description)


class AIAPIServerException(AIAPIBaseException):
    pass


class AIAPIAuthenticatorException(AIAPIBaseException):
    pass


class AIAPIAuthorizationException(AIAPIServerException):
    pass


class AIAPIInvalidRequestException(AIAPIServerException):
    pass


class AIAPINotFoundException(AIAPIServerException):
    pass


class AIAPIPreconditionFailedException(AIAPIServerException):
    pass


class AIAPIRequestException(AIAPIBaseException):
    pass
