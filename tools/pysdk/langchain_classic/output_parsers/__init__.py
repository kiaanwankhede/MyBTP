"""The parsers of langchain_core, and StructuredOutputParser with ResponseSchema: named fields without a class."""
from langchain_core.exceptions import OutputParserException
from langchain_core.output_parsers import (BaseOutputParser, CommaSeparatedListOutputParser, JsonOutputParser, PydanticOutputParser,  # noqa: F401
                                           StrOutputParser, parse_json)


class ResponseSchema:
    def __init__(self, name, description, type="string"):
        self.name, self.description, self.type = name, description, type


class StructuredOutputParser(BaseOutputParser):
    def __init__(self, response_schemas):
        self.response_schemas = response_schemas

    @classmethod
    def from_response_schemas(cls, response_schemas):
        return cls(response_schemas)

    def get_format_instructions(self, only_json=False):
        fields = "\n".join(f'\t"{s.name}": {s.type}  // {s.description}' for s in self.response_schemas)
        return f"Answer with a JSON object in a Markdown code block. It has these fields:\n\n```json\n{{\n{fields}\n}}\n```"

    def parse(self, text):
        data = parse_json(text)
        for s in self.response_schemas:
            if s.name not in data:
                raise OutputParserException(f"Got invalid return object. Expected key `{s.name}` to be present, but got {data}", llm_output=text)
        return data
