"""Metaflow for the MyBTP practice kernel (package sap-ai-core-metaflow / metaflow): FlowSpec, @step, Parameter, current.
`python flow.py show` prints the steps and their transitions; `python flow.py run` runs the steps locally in order and prints
Metaflow-style task logs. The datastore settings come from $HOME/.metaflowconfig/config.json (METAFLOW_DEFAULT_DATASTORE);
with s3 the artifacts are written to the practice object store, otherwise to .metaflow in the current folder."""
import ast
import datetime as _dt
import json
import os
import sys
import time

__version__ = "2.12.36"
_SAP_PLUGIN = "1.1.20"


class _Current:
    flow_name = None
    run_id = None
    step_name = None
    task_id = None
    username = None

    def __repr__(self):
        return f"current(flow_name={self.flow_name!r}, run_id={self.run_id!r}, step_name={self.step_name!r})"


current = _Current()


def step(f):
    f._is_step = True
    return f


class Parameter:
    def __init__(self, name, default=None, help=None, type=None, required=False):
        self.name, self.default, self.help, self.type, self.required = name, default, help, type, required


def _ts():
    return _dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]


def _config():
    for home in [os.environ.get("HOME"), "/root", "/home/user"]:
        if not home:
            continue
        p = os.path.join(home, ".metaflowconfig", "config.json")
        if os.path.isfile(p):
            try:
                with open(p) as f:
                    return p, json.load(f)
            except ValueError as e:
                raise SystemExit(f"Metaflow config {p} is not valid JSON: {e}")
    return None, {}


def _graph(cls):
    """Steps and their next steps, from the flow's source code (self.next(self.a, self.b))."""
    steps = [n for n, v in cls.__dict__.items() if callable(v) and getattr(v, "_is_step", False)]
    nxt = {s: [] for s in steps}
    src = None
    try:
        with open(sys.argv[0]) as f:
            src = f.read()
    except OSError:
        pass
    if src:
        for node in ast.walk(ast.parse(src)):
            if isinstance(node, ast.ClassDef) and node.name == cls.__name__:
                for fn in node.body:
                    if isinstance(fn, ast.FunctionDef) and fn.name in nxt:
                        for c in ast.walk(fn):
                            if isinstance(c, ast.Call) and isinstance(c.func, ast.Attribute) and c.func.attr == "next":
                                nxt[fn.name] += [a.attr for a in c.args if isinstance(a, ast.Attribute)]
    return steps, nxt


def _doc(x, ind="    "):
    d = (x.__doc__ or "").strip("\n")
    lines = [l.strip() for l in d.splitlines()]
    return "\n".join(ind + l if l else "" for l in lines).rstrip()


class FlowSpec:
    def __init__(self, use_cli=True):
        self._next = None
        if use_cli:
            self._cli(sys.argv[1:])

    def next(self, *steps, foreach=None):
        self._next = [s.__name__ for s in steps]

    def _cli(self, args):
        cls = type(self)
        user = os.environ.get("USERNAME") or os.environ.get("USER") or "user"
        cmd = args[0] if args else None
        print(f"Metaflow {__version__}+ai-core({_SAP_PLUGIN}) executing {cls.__name__} for user:{user}")
        steps, nxt = _graph(cls)
        if "start" not in steps or "end" not in steps:
            print("Validating your flow...")
            raise SystemExit("    Validity checker found an issue on line 1:\n    Basic flow structure is not valid: a flow needs the steps 'start' and 'end'.")
        if cmd in (None, "--help", "help"):
            print("Usage: " + os.path.basename(sys.argv[0]) + " [OPTIONS] COMMAND [ARGS]...\n\nCommands:\n  check     Check that the flow is valid (default).\n  run       Run the workflow locally.\n  show      Show structure of the flow.\n  argo-workflows  Orchestrate on SAP AI Core (Argo Workflows) (sap-ai-core-metaflow)")
            return
        if cmd == "show":
            print()
            print(_doc(cls, ""))
            for s in steps:
                print(f"\nStep {s}")
                d = _doc(getattr(cls, s))
                if d:
                    print(d)
                if nxt[s]:
                    print("    => " + ", ".join(nxt[s]))
            print()
            return
        if cmd == "check":
            print("Validating your flow...\n    The graph looks good!")
            return
        if cmd != "run":
            raise SystemExit(f"Error: No such command '{cmd}'.")
        cfg_path, cfg = _config()
        store = cfg.get("METAFLOW_DEFAULT_DATASTORE", "local")
        print("Validating your flow...\n    The graph looks good!\nRunning pylint...\n    Pylint not found, so extra checks are disabled.")
        run_id = str(int(time.time() * 1000))
        current.flow_name, current.run_id, current.username = cls.__name__, run_id, user
        if store == "s3":
            root = cfg.get("METAFLOW_DATASTORE_SYSROOT_S3", "")
            if not root or "<" in root:
                raise SystemExit("    Metaflow service error:\n    METAFLOW_DATASTORE_SYSROOT_S3 is not set: replace <YOUR_S3_BUCKET_NAME> in " + str(cfg_path))
            creds = os.path.join(os.environ.get("HOME") or "/home/user", ".aws", "credentials")
            if not any(os.path.isfile(p) and "aws_access_key_id" in open(p).read() for p in [creds, "/root/.aws/credentials", "/home/user/.aws/credentials"]):
                raise SystemExit("    S3 access failed:\n    Unable to locate credentials. Create ~/.aws/credentials with aws_access_key_id and aws_secret_access_key.")
        else:
            root = os.path.join(os.getcwd(), ".metaflow")
            os.makedirs(os.path.join(root, cls.__name__, run_id), exist_ok=True)
        print(f"{_ts()} Workflow starting (run-id {run_id}):")
        cur, n = "start", 1
        pid = 4100
        while cur:
            tid = n
            current.step_name, current.task_id = cur, str(tid)
            pre = f"{_ts()} [{run_id}/{cur}/{tid} (pid {pid + n})]"
            print(f"{pre} Task is starting.")
            self._next = None
            import io
            import contextlib
            buf = io.StringIO()
            try:
                with contextlib.redirect_stdout(buf):
                    getattr(self, cur)()
            except Exception as e:
                for l in buf.getvalue().splitlines():
                    print(f"{pre} {l}")
                print(f"{pre} {type(e).__name__}: {e}")
                print(f"{pre} Task failed.")
                print(f"{_ts()} Workflow failed.")
                raise SystemExit(1)
            for l in buf.getvalue().splitlines():
                print(f"{_ts()} [{run_id}/{cur}/{tid} (pid {pid + n})] {l}")
            print(f"{_ts()} [{run_id}/{cur}/{tid} (pid {pid + n})] Task finished successfully.")
            if cur == "end":
                break
            nx = self._next or nxt.get(cur) or []
            if not nx:
                raise SystemExit(f"Step {cur} did not call self.next()")
            cur, n = nx[0], n + 1
        if store == "s3":
            print(f"{_ts()} Artifacts stored in {root}/{cls.__name__}/{run_id}")
        print(f"{_ts()} Done!")
        try:
            import _mybtp
            _mybtp.emit("metaflow-run", {"flow": cls.__name__, "steps": n, "store": store, "user": user})
        except Exception:
            pass
