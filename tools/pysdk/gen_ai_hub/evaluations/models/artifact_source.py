from .show import Shown


class ArtifactSource(Shown):
    """A dataset that is in the object store already and registered as an artifact of SAP AI Core.

    Parameters
    ----------
    artifact_id : str
        The ID of the artifact. Its URL (ai://<object store secret>/<folder>) leads to a folder or a file.
    path : str
        The file inside this folder, for example "testdata/questions.csv".
    file_type : str, optional
        csv, json or jsonl. Without it, the ending of the file decides."""

    def __init__(self, artifact_id: str, path: str = "", file_type: str | None = None):
        self.artifact_id, self.path, self.file_type = artifact_id, path, file_type
