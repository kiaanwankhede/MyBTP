class ParameterBinding:
    def __init__(self, key, value):
        self.key = key
        self.value = value

    def to_dict(self):
        return {"key": self.key, "value": self.value}

    def __repr__(self):
        return f"ParameterBinding(key={self.key!r}, value={self.value!r})"
