"""How an agent gives its last answer as data: create_agent(..., response_format=ToolStrategy(Answer)). The class alone works too."""


class ProviderStrategy:
    """The model has an answer by a schema built in."""

    def __init__(self, schema, **_):
        self.schema = schema


class ToolStrategy(ProviderStrategy):
    """The schema goes to the model as one more tool."""
