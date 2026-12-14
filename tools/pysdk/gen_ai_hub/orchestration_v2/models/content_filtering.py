from .base import JSONSerializable, ser


class InputFiltering(JSONSerializable):
    def __init__(self, filters):
        self.filters = filters

    def to_dict(self):
        return {"filters": [ser(f) for f in self.filters]}


class OutputFiltering(InputFiltering):
    def __init__(self, filters, stream_options=None):
        super().__init__(filters)


class FilteringModuleConfig(JSONSerializable):
    def __init__(self, input=None, output=None):
        self.input, self.output = input, output

    def to_dict(self):
        d = {}
        if self.input:
            d["input"] = ser(self.input)
        if self.output:
            d["output"] = ser(self.output)
        return d
