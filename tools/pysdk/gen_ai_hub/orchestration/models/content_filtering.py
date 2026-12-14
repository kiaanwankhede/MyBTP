from .base import JSONSerializable, ser


class InputFiltering(JSONSerializable):
    def __init__(self, filters):
        self.filters = filters

    def to_dict(self):
        return {"filters": [ser(f) for f in self.filters]}


class OutputFiltering(InputFiltering):
    def __init__(self, filters, stream_options=None):
        super().__init__(filters)
        self.stream_options = stream_options


class ContentFiltering(JSONSerializable):
    def __init__(self, input_filtering=None, output_filtering=None):
        self.input_filtering, self.output_filtering = input_filtering, output_filtering

    def to_dict(self):
        d = {}
        if self.input_filtering:
            d["input"] = ser(self.input_filtering)
        if self.output_filtering:
            d["output"] = ser(self.output_filtering)
        return d
