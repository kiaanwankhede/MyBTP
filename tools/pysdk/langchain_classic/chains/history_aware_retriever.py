from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnableBranch, RunnableLambda


def create_history_aware_retriever(llm, retriever, prompt):
    """The model makes a question that can stand alone from the chat history and the new question; the retriever searches with it."""
    if "input" not in prompt.input_variables:
        raise ValueError(f"Expected `input` to be a prompt variable, but got {prompt.input_variables}")
    return RunnableBranch((lambda x: not x.get("chat_history"), RunnableLambda(lambda x: x["input"]) | retriever), prompt | llm | StrOutputParser() | retriever)
