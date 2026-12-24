"""Streaming: the answer comes in pieces."""
from .base import ABCBaseModel


class GlobalStreamOptions(ABCBaseModel):
    """chunk_size: about how many characters a piece has (100 without a value). delimiters: a piece ends at one of these texts."""
    enabled: bool = False
    chunk_size: int | None = None
    delimiters: list[str] | None = None
