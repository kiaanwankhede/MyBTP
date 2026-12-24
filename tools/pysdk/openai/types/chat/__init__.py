from ..._models import (ChatCompletion, ChatCompletionChunk, ChatCompletionMessage, ChatCompletionMessageFunctionToolCall,  # noqa: F401
                        ParsedChatCompletion, ParsedChatCompletionMessage, ParsedChoice)

ChatCompletionMessageToolCall = ChatCompletionMessageFunctionToolCall
# messages and tools are plain dictionaries; these names are for type hints
ChatCompletionMessageParam = ChatCompletionToolParam = ChatCompletionSystemMessageParam = ChatCompletionUserMessageParam = dict
ChatCompletionAssistantMessageParam = ChatCompletionToolMessageParam = ChatCompletionFunctionToolParam = dict
