from __future__ import annotations

from .base import ABCBaseModel


class BatchInput(ABCBaseModel):
    """The file with the requests, one JSON object per line: ai://<object store secret>/<path>/input.jsonl"""
    uri: str


class BatchOutput(ABCBaseModel):
    """The folder for the answers, with a slash at the end: ai://<object store secret>/<folder>/"""
    uri: str


class BatchSpec(ABCBaseModel):
    provider: str
    model: str


class BatchCreateRequest(ABCBaseModel):
    type: str
    input: BatchInput
    output: BatchOutput
    spec: BatchSpec
