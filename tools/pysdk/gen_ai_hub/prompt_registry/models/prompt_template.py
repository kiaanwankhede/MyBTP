class PromptTemplate:
    def __init__(self, role, content):
        self.role, self.content = role, content

    def to_dict(self):
        return {"role": self.role, "content": self.content}


class PromptTemplateSpec:
    def __init__(self, template, defaults=None, additional_fields=None, response_format=None, tools=None):
        self.template, self.defaults, self.additional_fields = template, defaults or {}, additional_fields

    def to_dict(self):
        d = {"template": [t.to_dict() if hasattr(t, "to_dict") else t for t in self.template], "defaults": self.defaults}
        if self.additional_fields:
            d["additionalFields"] = self.additional_fields
        return d
