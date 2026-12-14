from enum import Enum


class Artifact:
    class Kind(Enum):
        MODEL = "model"
        DATASET = "dataset"
        RESULTSET = "resultset"
        OTHER = "other"

    def __init__(self, name=None, kind=None, url=None, scenario_id=None, description=None, labels=None, id=None, **kw):
        self.id, self.name, self.kind, self.url, self.scenario_id, self.description, self.labels = id, name, kind, url, scenario_id, description, labels or []
