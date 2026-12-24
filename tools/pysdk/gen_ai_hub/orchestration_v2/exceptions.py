class OrchestrationError(Exception):
    """The orchestration service answered with an error.

    message says what is wrong, location in which module, code is the HTTP status, and intermediate_results has the results
    of the modules that ran before the error, for example the scores of a content filter."""

    def __init__(self, request_id=None, message="", code=None, location=None, intermediate_results=None, headers=None):
        self.request_id, self.message, self.code, self.location = request_id, message, code, location
        self.intermediate_results = self.module_results = intermediate_results or {}
        self.headers = headers or {}
        super().__init__(message)


class OrchestrationErrorList(Exception):
    """A configuration with fallbacks, and none of them worked: errors has one OrchestrationError for each set of modules."""

    def __init__(self, errors):
        self.errors = errors
        super().__init__("\n".join(e.message for e in errors))
