class LangChainException(Exception):
    pass


class OutputParserException(ValueError, LangChainException):
    """The answer of the model does not have the form that a parser wants. llm_output has the answer."""

    def __init__(self, error, observation=None, llm_output=None, send_to_llm=False):
        super().__init__(error)
        self.observation, self.llm_output, self.send_to_llm = observation, llm_output, send_to_llm
