"""langchain-classic 1.1.0 (practice build): the parts of LangChain from before version 1.0 that programs still use: prompts, chains,
memory, AgentExecutor. New programs take langchain_core (prompts, LCEL) and langchain.agents.create_agent."""
from langchain_core.prompts import ChatPromptTemplate, PromptTemplate  # noqa: F401

__version__ = "1.1.0"
