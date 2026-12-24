from gen_ai_hub.evaluations.exceptions import EvaluationConfigError


class ValidationCollector:
    """Collects problems, so that one call shows all of them and not only the first."""

    def __init__(self):
        self.errors = []

    def add_error(self, code, message):
        self.errors.append((code, message))

    def has_errors(self):
        return bool(self.errors)

    def has_error_code(self, code):
        return any(c == code for c, _ in self.errors)

    def raise_if_errors(self):
        if self.errors:
            raise EvaluationConfigError(self.errors)
