import json


def parse_partial_json(text):
    """The value of a JSON text that may stop in the middle, as it does in a stream. None when nothing can be read yet."""
    try:
        return json.loads(text, strict=False)
    except ValueError:
        pass
    closing, quoted, escaped = [], False, False
    for ch in text:
        if quoted:
            quoted, escaped = ch != '"' or escaped, ch == "\\" and not escaped
        elif ch == '"':
            quoted = True
        elif ch in "{[":
            closing.append("}" if ch == "{" else "]")
        elif ch in "}]" and closing:
            closing.pop()
    text = text + '"' if quoted else text
    while text:  # drop the end until the rest can be read
        try:
            return json.loads(text.rstrip().rstrip(",") + "".join(reversed(closing)), strict=False)
        except ValueError:
            last = text[-1]
            if last in "}]":
                closing.append("}" if last == "}" else "]")
            elif last in "{[" and closing:
                closing.pop()
            text = text[:-1]
    return None
