"""urllib3 (MyBTP practice build): the settings that SAP's libraries hand over. The calls go through the MyBTP page."""
from . import exceptions
from .util.retry import Retry

__version__ = "1.26.20"


def disable_warnings(category=None):
    pass
