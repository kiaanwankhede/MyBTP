from .base import JSONSerializable

CATS = ["violent_crimes", "non_violent_crimes", "sex_crimes", "child_exploitation", "defamation", "specialized_advice",
        "privacy", "intellectual_property", "indiscriminate_weapons", "hate", "self_harm", "sexual_content", "elections",
        "code_interpreter_abuse"]


class LlamaGuard38bFilter(JSONSerializable):
    def __init__(self, **kw):
        bad = [k for k in kw if k not in CATS]
        if bad:
            raise TypeError(f"LlamaGuard38bFilter got unexpected keyword argument(s) {bad}. Categories: {CATS}")
        self.cats = {k: bool(v) for k, v in kw.items()}

    def config(self):
        return dict(self.cats)

    def to_dict(self):
        return {"type": "llama_guard_3_8b", "config": self.config()}
