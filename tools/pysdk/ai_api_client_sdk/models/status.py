from enum import Enum


class Status(Enum):
    UNKNOWN = "UNKNOWN"
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    DEAD = "DEAD"
    STOPPING = "STOPPING"
    STOPPED = "STOPPED"
    DELETING = "DELETING"


class StatusFromStr:
    @staticmethod
    def of(v):
        try:
            return Status(v)
        except ValueError:
            return Status.UNKNOWN
