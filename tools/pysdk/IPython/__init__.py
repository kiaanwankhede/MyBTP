"""IPython (the parts a notebook cell uses): display, Markdown, HTML, JSON, clear_output."""
from . import display as display_mod  # noqa: F401
from .display import display  # noqa: F401
version_info = (9, 6, 0)
__version__ = "9.6.0"


def get_ipython():
    return None
