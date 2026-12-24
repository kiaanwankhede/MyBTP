class BatchServiceError(Exception):
    """The batch service refused a call: message, code (HTTP status) and request_id."""

    def __init__(self, message, code=None, request_id=None):
        super().__init__(message)
        self.message, self.code, self.request_id = message, code, request_id
