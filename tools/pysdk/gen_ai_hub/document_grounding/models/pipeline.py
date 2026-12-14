class CommonConfiguration:
    def __init__(self, destination):
        self.destination = destination

    def to_dict(self):
        return {"destination": self.destination}


class _PipelineCreateRequest:
    type = ""

    def __init__(self, configuration, metadata=None):
        self.configuration, self.metadata = configuration, metadata

    def to_dict(self):
        d = {"type": self.type, "configuration": self.configuration.to_dict() if hasattr(self.configuration, "to_dict") else self.configuration}
        if self.metadata:
            d["metadata"] = self.metadata
        return d


class S3PipelineCreateRequest(_PipelineCreateRequest):
    type = "S3"


class SFTPPipelineCreateRequest(_PipelineCreateRequest):
    type = "SFTP"


class MSSharePointPipelineCreateRequest(_PipelineCreateRequest):
    type = "MSSharePoint"
