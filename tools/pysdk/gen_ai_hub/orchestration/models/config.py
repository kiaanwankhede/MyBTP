from .base import JSONSerializable, ser


class OrchestrationConfig(JSONSerializable):
    def __init__(self, template, llm, filtering=None, data_masking=None, grounding=None, input_translation=None,
                 output_translation=None, stream_options=None):
        self.template, self.llm, self.filtering, self.data_masking, self.grounding = template, llm, filtering, data_masking, grounding
        self.input_translation, self.output_translation = input_translation, output_translation

    def to_dict(self):
        mc = {"templating_module_config": ser(self.template), "llm_module_config": ser(self.llm)}
        if self.filtering:
            mc["filtering_module_config"] = ser(self.filtering)
        if self.data_masking:
            mc["masking_module_config"] = ser(self.data_masking)
        if self.grounding:
            mc["grounding_module_config"] = ser(self.grounding)
        if self.input_translation:
            mc["input_translation_module_config"] = ser(self.input_translation)
        if self.output_translation:
            mc["output_translation_module_config"] = ser(self.output_translation)
        return {"module_configurations": mc}
