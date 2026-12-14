"""Where the SDKs find the SAP AI Core credentials: arguments, then AICORE_* environment variables, then
AICORE_SERVICE_KEY (the service key JSON), then $AICORE_HOME/config.json (default ~/.aicore/config.json)."""
import json
import os

KEYS = {"base_url": "AICORE_BASE_URL", "auth_url": "AICORE_AUTH_URL", "client_id": "AICORE_CLIENT_ID",
        "client_secret": "AICORE_CLIENT_SECRET", "resource_group": "AICORE_RESOURCE_GROUP"}


def config_path(profile=None):
    home = os.environ.get("AICORE_HOME") or os.path.expanduser("~/.aicore")
    prof = profile or os.environ.get("AICORE_PROFILE")
    return os.path.join(home, f"config_{prof}.json" if prof and prof != "default" else "config.json")


def resolve(profile=None, **given):
    path = config_path(profile)
    file = {}
    if os.path.isfile(path):
        try:
            file = json.load(open(path, encoding="utf-8"))
        except ValueError as e:
            raise ValueError(f"{path} is not valid JSON: {e}") from None
    sk = {}
    if os.environ.get("AICORE_SERVICE_KEY"):
        try:
            sk = json.loads(os.environ["AICORE_SERVICE_KEY"])
        except ValueError:
            raise ValueError("AICORE_SERVICE_KEY is not valid JSON. Keep the service key on one line.") from None
    from_key = {"base_url": (sk.get("serviceurls") or {}).get("AI_API_URL"), "auth_url": sk.get("url"),
                "client_id": sk.get("clientid"), "client_secret": sk.get("clientsecret")}
    out = {}
    for k, env in KEYS.items():
        out[k] = given.get(k) or os.environ.get(env) or from_key.get(k) or file.get(env) or file.get(k)
    out["resource_group"] = out["resource_group"] or "default"
    missing = [KEYS[k] for k in ("base_url", "auth_url", "client_id", "client_secret") if not out[k]]
    if missing:
        raise ValueError("SAP AI Core credentials not found: " + ", ".join(missing) + ". Set the environment variables, "
                         f"AICORE_SERVICE_KEY, or create {path} with these keys.")
    return out
