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


class AIAPIAuthorizationException(AIAPIBaseException):
    pass


class AIAPIInvalidRequestException(AIAPIBaseException):
    pass


class AIAPINotFoundException(AIAPIBaseException):
    pass


class AIAPIPreconditionFailedException(AIAPIBaseException):
    pass


class AIAPIRequestException(AIAPIBaseException):
    pass
