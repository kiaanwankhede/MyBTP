def last_of(pieces):
    """The whole value of a stream: texts and message chunks are added up, dictionaries joined."""
    whole = None
    for p in pieces:
        if whole is None:
            whole = p
        elif isinstance(whole, dict) and isinstance(p, dict):
            whole = {**whole, **p}
        else:
            try:
                whole = whole + p
            except TypeError:
                whole = p
    return whole
