"""python-dotenv 1.2.4 (practice build): load_dotenv, dotenv_values, find_dotenv."""
import os


def find_dotenv(filename=".env", raise_error_if_not_found=False, usecwd=True):
    d = os.getcwd()
    while True:
        p = os.path.join(d, filename)
        if os.path.isfile(p):
            return p
        if d in ("/", ""):
            break
        d = os.path.dirname(d)
    if raise_error_if_not_found:
        raise IOError("File not found")
    return ""


def dotenv_values(dotenv_path=None, **kw):
    p = dotenv_path or find_dotenv()
    out = {}
    if not p or not os.path.isfile(p):
        return out
    for line in open(p, encoding="utf-8").read().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[7:]
        k, v = line.split("=", 1)
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
            v = v[1:-1]
        out[k.strip()] = v
    return out


def load_dotenv(dotenv_path=None, override=False, **kw):
    vals = dotenv_values(dotenv_path)
    for k, v in vals.items():
        if override or k not in os.environ:
            os.environ[k] = v
    return bool(vals)
