class MemorySaver:
    """Keeps the state of each thread (config["configurable"]["thread_id"]) in memory."""

    def __init__(self):
        self.storage = {}


InMemorySaver = MemorySaver
