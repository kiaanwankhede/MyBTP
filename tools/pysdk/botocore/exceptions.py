class BotoCoreError(Exception):
    pass


class NoCredentialsError(BotoCoreError):
    def __init__(self):
        super().__init__("Unable to locate credentials")


class ParamValidationError(BotoCoreError):
    def __init__(self, report):
        super().__init__(f"Parameter validation failed:\n{report}")


class ClientError(Exception):
    def __init__(self, error_response, operation_name):
        self.response = error_response
        self.operation_name = operation_name
        e = error_response.get("Error", {})
        super().__init__(f"An error occurred ({e.get('Code')}) when calling the {operation_name} operation: {e.get('Message')}")
