import os

from .artifact_source import ArtifactSource
from .show import Shown


class Dataset(Shown):
    """The rows that an evaluation works with.

    Parameters
    ----------
    source : str or ArtifactSource
        The path of a CSV, JSON or JSONL file on this computer (the client uploads it), or a file that is in the object store already.
        Every row gives the values for the variables of the prompt. A column with the expected answer is needed by metrics that compare."""

    def __init__(self, source: "str | ArtifactSource"):
        self.source = source if isinstance(source, ArtifactSource) else os.fspath(source)

    @property
    def path(self) -> str:
        return self.source.path if isinstance(self.source, ArtifactSource) else self.source

    @property
    def file_type(self) -> str:
        """csv, json or jsonl"""
        given = self.source.file_type if isinstance(self.source, ArtifactSource) else None
        return (given or os.path.splitext(self.path)[1].lstrip(".")).lower()
