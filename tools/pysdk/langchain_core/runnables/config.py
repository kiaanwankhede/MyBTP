"""The configuration of a call: {"configurable": {...}, "tags": [...], "metadata": {...}, "callbacks": [...], "recursion_limit": 25}"""
RunnableConfig = dict


def merge_configs(*configs):
    out = {}
    for c in configs:
        for k, v in (c or {}).items():
            if k in ("configurable", "metadata"):
                out[k] = {**out.get(k, {}), **v}
            elif k == "tags":
                out[k] = sorted({*out.get(k, []), *v})
            elif v is not None:
                out[k] = v
    return out


def ensure_config(config=None):
    return merge_configs(config)
