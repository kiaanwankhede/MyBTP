class ConfigurableFieldSpec:
    """A key that a call may have in config["configurable"]."""

    def __init__(self, id, annotation=str, name=None, description=None, default=None, is_shared=False, dependencies=None):
        self.id, self.annotation, self.name, self.description, self.default, self.is_shared = id, annotation, name, description, default, is_shared
