from _mybtp.model import Model


class ABCBaseModel(Model):
    """What a program sends: unknown names are refused."""


class ResponseBaseModel(Model):
    """What the service answers: new fields are kept."""
    extra = "allow"
