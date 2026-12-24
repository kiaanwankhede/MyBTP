from langchain_core.retrievers import BaseRetriever
from langchain_core.runnables import RunnableLambda, RunnablePassthrough


def create_retrieval_chain(retriever, combine_docs_chain):
    """{"input": question} becomes {"input", "context": the documents found, "answer"}. A retriever that knows the chat history gets
    the whole input, another one only the question."""
    find = RunnableLambda(lambda x: x["input"]) | retriever if isinstance(retriever, BaseRetriever) else retriever
    return RunnablePassthrough.assign(context=find) | RunnablePassthrough.assign(answer=combine_docs_chain)
