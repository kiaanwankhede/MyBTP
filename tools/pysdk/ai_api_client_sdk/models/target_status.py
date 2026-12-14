from enum import Enum


class TargetStatus(Enum):
    RUNNING = "RUNNING"
    STOPPED = "STOPPED"
    DELETED = "DELETED"
