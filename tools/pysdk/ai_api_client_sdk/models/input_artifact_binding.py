class InputArtifactBinding:
    def __init__(self, key, artifact_id):
        self.key = key
        self.artifact_id = artifact_id

    def to_dict(self):
        return {"key": self.key, "artifactId": self.artifact_id}
