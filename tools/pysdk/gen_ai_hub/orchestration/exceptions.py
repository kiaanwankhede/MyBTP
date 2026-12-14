class OrchestrationError(Exception):
    def __init__(self, request_id, message, code, location, module_results=None):
        self.request_id, self.message, self.code, self.location = request_id, message, code, location
        self.module_results = module_results or {}
        super().__init__(message)
