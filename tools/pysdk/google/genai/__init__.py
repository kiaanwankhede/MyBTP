"""google-genai (practice build): the types and errors of Google's Gen AI SDK. Gemini itself is reached through SAP AI Core, with
the Client of gen_ai_hub.proxy.native.google_genai."""
from . import errors, types  # noqa: F401

__version__ = "2.34.0"


class Client:
    def __init__(self, *args, **kw):
        raise ValueError("The practice kernel has no way to Google itself. Gemini runs in SAP AI Core: "
                         "from gen_ai_hub.proxy.native.google_genai import Client")
