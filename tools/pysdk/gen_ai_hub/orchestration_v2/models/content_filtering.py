"""The filtering module: filters for the prompt (input) and for the answer (output)."""
from .base import ABCBaseModel
from .content_filter import (AzureContentSafetyInputFilterConfig, AzureContentSafetyOutputFilterConfig, ContentFilter, FilteringStreamOptions,
                             GraniteGuardian41FilterConfig, LlamaGuard38bFilterConfig)


class InputFiltering(ABCBaseModel):
    filters: list[AzureContentSafetyInputFilterConfig | LlamaGuard38bFilterConfig | GraniteGuardian41FilterConfig | ContentFilter]


class OutputFiltering(ABCBaseModel):
    filters: list[AzureContentSafetyOutputFilterConfig | LlamaGuard38bFilterConfig | GraniteGuardian41FilterConfig | ContentFilter]
    stream_options: FilteringStreamOptions | None = None


class FilteringModuleConfig(ABCBaseModel):
    input: InputFiltering | None = None
    output: OutputFiltering | None = None

    def check(self):
        if not self.input and not self.output:
            raise ValueError("set input, output or both: a filtering module without filters has nothing to do")
