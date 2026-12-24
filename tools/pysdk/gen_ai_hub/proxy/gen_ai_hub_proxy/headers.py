"""More headers for every request: set_headers_addition() of a client, temporary_headers_addition() for a block of code."""
import contextlib
import contextvars

_block = contextvars.ContextVar("headers of the with block", default={})


@contextlib.contextmanager
def temporary_headers_addition(headers):
    """with temporary_headers_addition(headers={"X-USECASE-ID": "leave-assistant"}): ... Inside the block these headers win over the client's own."""
    token = _block.set({**_block.get(), **(headers or {})})
    try:
        yield
    finally:
        _block.reset(token)


def block_headers():
    return dict(_block.get())
