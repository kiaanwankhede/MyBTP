"""Chains as classes, from before LCEL. Each one takes a dictionary and gives it back with its result."""
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import Runnable

from ..memory import ConversationBufferMemory
from .combine_documents import create_stuff_documents_chain  # noqa: F401
from .history_aware_retriever import create_history_aware_retriever  # noqa: F401
from .retrieval import create_retrieval_chain  # noqa: F401

QA = PromptTemplate.from_template("Answer the question with the help of the context. If the context does not contain the answer, say that you do not know it.\n\n"
                                  "Context:\n{context}\n\nQuestion: {question}\nAnswer:")
STANDALONE = PromptTemplate.from_template("Rephrase the follow-up question so that it can be understood without the conversation. Answer only with the question.\n\n"
                                          "Conversation:\n{chat_history}\n\nFollow-up question: {question}\nStandalone question:")


class Chain(Runnable):
    """A subclass has input_keys, output_keys and _call(inputs)."""
    memory, verbose = None, False
    input_keys, output_keys = (), ("text",)

    def _call(self, inputs):
        raise NotImplementedError

    def invoke(self, input, config=None, **kw):
        remembered = self.memory.load_memory_variables(input) if self.memory else {}
        if not isinstance(input, dict):
            wanted = [k for k in self.input_keys if k not in remembered]
            if len(wanted) != 1:
                raise ValueError(f"A single string input was passed in, but this chain expects multiple inputs ({ {*wanted} }). When a chain expects multiple inputs, "
                                 "please call it by passing in a dictionary, eg `chain({'foo': 1, 'bar': 2})`")
            input = {wanted[0]: input}
        inputs = {**input, **remembered}
        missing = {*self.input_keys} - {*inputs}
        if missing:
            raise ValueError(f"Missing some input keys: {missing}")
        outputs = self._call(inputs)
        if self.memory:
            self.memory.save_context(input, outputs)
        return {**inputs, **outputs}

    __call__ = invoke

    def run(self, *args, **kw):
        """The result alone."""
        if len(self.output_keys) != 1:
            raise ValueError(f"`run` not supported when there is not exactly one output key. Got {list(self.output_keys)}.")
        return self.invoke(args[0] if args else kw)[self.output_keys[0]]

    predict = run


class LLMChain(Chain):
    """A prompt and a model. Today: prompt | llm | StrOutputParser()"""

    def __init__(self, llm=None, prompt=None, output_key="text", output_parser=None, memory=None, verbose=False, **kw):
        self.llm, self.prompt, self.output_key, self.output_parser = llm, prompt, output_key, output_parser or StrOutputParser()
        self.memory, self.verbose = memory, verbose

    input_keys = property(lambda self: self.prompt.input_variables)
    output_keys = property(lambda self: [self.output_key])

    def _call(self, inputs):
        asked = self.prompt.invoke({k: inputs[k] for k in self.prompt.input_variables})
        if self.verbose:
            print(f"Prompt after formatting:\n{asked.to_string()}\n")
        return {self.output_key: (self.llm | self.output_parser).invoke(asked)}


class ConversationChain(LLMChain):
    """A chat that remembers. Today: RunnableWithMessageHistory"""
    PROMPT = PromptTemplate.from_template("This is a friendly conversation between a human and an AI. The AI says so when it does not know something.\n\n"
                                          "Conversation so far:\n{history}\nHuman: {input}\nAI:")

    def __init__(self, llm=None, prompt=None, memory=None, **kw):
        super().__init__(llm, prompt or self.PROMPT, output_key="response", memory=memory or ConversationBufferMemory(), **kw)


class SimpleSequentialChain(Chain):
    """The result of a chain is the input of the next one."""
    input_keys, output_keys = ["input"], ["output"]

    def __init__(self, chains, verbose=False, **kw):
        self.chains, self.verbose = chains, verbose

    def _call(self, inputs):
        text = inputs["input"]
        for c in self.chains:
            text = c.run(text)
            if self.verbose:
                print(text)
        return {"output": text}


class RetrievalQA(Chain):
    """A question, answered with the documents of a retriever. Today: create_retrieval_chain"""
    input_keys = ["query"]

    def __init__(self, llm, retriever, prompt=None, return_source_documents=False, **kw):
        self.llm, self.retriever, self.prompt, self.return_source_documents = llm, retriever, prompt or QA, return_source_documents

    output_keys = property(lambda self: ["result", "source_documents"] if self.return_source_documents else ["result"])

    @classmethod
    def from_chain_type(cls, llm, chain_type="stuff", retriever=None, chain_type_kwargs=None, **kw):
        return cls(llm, retriever, (chain_type_kwargs or {}).get("prompt"), **kw)

    @classmethod
    def from_llm(cls, llm, retriever=None, prompt=None, **kw):
        return cls(llm, retriever, prompt, **kw)

    def _call(self, inputs):
        documents = self.retriever.invoke(inputs["query"])
        answer = create_stuff_documents_chain(self.llm, self.prompt).invoke({"context": documents, "question": inputs["query"]})
        return {"result": answer, **({"source_documents": documents} if self.return_source_documents else {})}


class ConversationalRetrievalChain(Chain):
    """RetrievalQA with follow-up questions: the model first makes a question that can stand alone."""

    def __init__(self, llm, retriever, prompt=None, condense_question_prompt=None, memory=None, return_source_documents=False, verbose=False, **kw):
        self.llm, self.retriever, self.prompt, self.condense = llm, retriever, prompt or QA, condense_question_prompt or STANDALONE
        self.memory, self.return_source_documents, self.verbose = memory, return_source_documents, verbose

    input_keys = ["question", "chat_history"]
    output_keys = property(lambda self: ["answer", "source_documents"] if self.return_source_documents else ["answer"])

    @classmethod
    def from_llm(cls, llm, retriever, condense_question_prompt=None, combine_docs_chain_kwargs=None, **kw):
        return cls(llm, retriever, (combine_docs_chain_kwargs or {}).get("prompt"), condense_question_prompt, **kw)

    @staticmethod
    def _told(history):
        """The history as text: from a text, messages, or pairs (question, answer)."""
        if isinstance(history, str):
            return history
        return "\n".join(f"Human: {m[0]}\nAssistant: {m[1]}" if isinstance(m, (tuple, list)) else f"{'Human' if m.type == 'human' else 'Assistant'}: {m.text}" for m in history)

    def _call(self, inputs):
        question, told = inputs["question"], self._told(inputs["chat_history"])
        if told:
            question = (self.condense | self.llm | StrOutputParser()).invoke({"chat_history": told, "question": question})
            if self.verbose:
                print("Standalone question:", question)
        documents = self.retriever.invoke(question)
        answer = create_stuff_documents_chain(self.llm, self.prompt).invoke({"context": documents, "question": question})
        return {"answer": answer, **({"source_documents": documents} if self.return_source_documents else {})}
