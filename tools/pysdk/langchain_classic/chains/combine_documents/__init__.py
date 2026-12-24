"""create_stuff_documents_chain: all documents as one text in the prompt."""
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import RunnablePassthrough

DOCUMENT = PromptTemplate.from_template("{page_content}")


def create_stuff_documents_chain(llm, prompt, *, output_parser=None, document_prompt=None, document_separator="\n\n", document_variable_name="context"):
    if document_variable_name not in prompt.input_variables:
        raise ValueError(f"Prompt must accept {document_variable_name} as an input variable. Received prompt with input variables: {prompt.input_variables}")
    one = document_prompt or DOCUMENT

    def as_text(inputs):
        return document_separator.join(one.format(**{v: d.page_content if v == "page_content" else d.metadata[v] for v in one.input_variables}) for d in inputs[document_variable_name])
    return RunnablePassthrough.assign(**{document_variable_name: as_text}) | prompt | llm | (output_parser or StrOutputParser())
