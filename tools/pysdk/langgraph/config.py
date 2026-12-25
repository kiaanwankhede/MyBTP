"""What a node can ask for while it runs."""
writers = []  # one list for each node that is running now


def get_stream_writer():
    """write({"done": 3}) inside a node: the data comes out of graph.stream(..., stream_mode="custom")."""
    if not writers:
        raise RuntimeError("Called get_config outside of a runnable context")
    return writers[-1].append
