"""Errors of the evaluation client."""
from .error_codes import ErrorCode  # noqa: F401


class EvaluationError(Exception):
    """code: one of ErrorCode, message: what is wrong."""

    def __init__(self, code, message):
        self.code, self.message = code, message
        super().__init__(f"{code.value}: {message}")


class EvaluationConfigError(EvaluationError, ValueError):
    """Problems in the list of evaluation configurations. errors has one (code, message) for each of them."""

    def __init__(self, errors):
        self.errors = list(errors)
        self.code, self.message = self.errors[0]
        lines = "\n".join(f"  - {code.value}: {message}" for code, message in self.errors)
        Exception.__init__(self, f"{len(self.errors)} problem{'s' if len(self.errors) > 1 else ''} in the evaluation configuration:\n{lines}")
