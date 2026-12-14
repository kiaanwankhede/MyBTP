"""streamlit 1.52 (MyBTP practice build). `streamlit run app.py` in the terminal of a dev space runs the script in the
browser's Python and shows the app in a preview tab. Like real Streamlit, the whole script runs again after every
interaction; widget values and st.session_state are kept between runs. Elements, layouts and widgets that SAP's sample
apps use are here; the page is drawn by MyBTP, not by Streamlit's React front end."""
import base64
import functools
import io
import json as _json
import os

__version__ = "1.52.0"

_APPS = {}      # app id -> {"session": SessionState, "cache": {}}
_R = None       # the current run


class RerunException(Exception):
    pass


class StopException(Exception):
    pass


class StreamlitAPIException(Exception):
    pass


class SessionState(dict):
    def __getattr__(self, k):
        try:
            return self[k]
        except KeyError:
            raise AttributeError(f'st.session_state has no attribute "{k}". Did you forget to initialize it? '
                                 'More info: https://docs.streamlit.io/develop/concepts/architecture/session-state#initialization') from None

    def __setattr__(self, k, v):
        self[k] = v

    def __delattr__(self, k):
        self.pop(k, None)


class _Run:
    def __init__(self, app, state):
        self.app = app
        self.state = state
        self.widgets = state.get("widgets", {})
        self.event = state.get("event") or {}
        self.uploads = state.get("uploads", {})
        self.root = []
        self.sidebar = []
        self.bottom = []
        self.config = {}
        self.counts = {}
        self.used_keys = set()
        self.toasts = []


def _session():
    return _APPS.setdefault(_R.app if _R else "_", {"session": SessionState(), "cache": {}})


session_state = SessionState()   # replaced by the app's session at the start of each run


def _mybtp_begin(app_id, state_json):
    global _R, session_state
    _R = _Run(app_id, _json.loads(state_json))
    a = _APPS.setdefault(app_id, {"session": SessionState(), "cache": {}})
    if _R.state.get("clear"):
        a["session"].clear()
        a["cache"].clear()
    session_state = a["session"]
    globals()["session_state"] = session_state
    _stack[:] = [_R.root]


def _mybtp_end():
    r = _R
    return _json.dumps({"config": r.config, "root": r.root, "sidebar": r.sidebar, "bottom": r.bottom, "toasts": r.toasts,
                        "session": {k: _short(v) for k, v in _session()["session"].items()}}, default=str)


def _short(v):
    s = repr(v)
    return s if len(s) < 200 else s[:197] + "..."


_stack = [[]]


def _key(kind, label, key):
    if key is not None:
        k = str(key)
        if k in _R.used_keys:
            raise StreamlitAPIException(f"There are multiple elements with the same `key='{k}'`. To fix this, please make sure that the `key` argument is unique for each element you create.")
        _R.used_keys.add(k)
        return k
    base = f"{kind}:{label}"
    n = _R.counts.get(base, 0)
    _R.counts[base] = n + 1
    return base if n == 0 else f"{base}:{n}"


def _mime_of(b):
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if b[:2] == b"\xff\xd8":
        return "image/jpeg"
    if b[:4] == b"GIF8":
        return "image/gif"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "image/webp"
    if b[:4] == b"RIFF" and b[8:12] == b"WAVE":
        return "audio/wav"
    if b[:3] == b"ID3" or b[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"):
        return "audio/mpeg"
    if b[4:8] == b"ftyp":
        return "video/mp4"
    if b[:5] == b"<?xml" or b.lstrip()[:4] == b"<svg":
        return "image/svg+xml"
    return "application/octet-stream"


def _media(src, kind, fmt=None):
    """Bytes, a file path, a URL, a file-like object or a PIL image -> a URL the page can show."""
    if src is None:
        return None
    if hasattr(src, "save") and hasattr(src, "size") and kind == "image":   # PIL image
        buf = io.BytesIO()
        src.save(buf, format="PNG")
        src = buf.getvalue()
    if hasattr(src, "getvalue"):
        src = src.getvalue()
    elif hasattr(src, "read"):
        src = src.read()
    if isinstance(src, str):
        if src.startswith(("http://", "https://", "data:")):
            return src
        if not os.path.exists(src):
            raise StreamlitAPIException(f"MediaFileStorageError: Error opening '{src}'")
        with open(src, "rb") as f:
            src = f.read()
    if isinstance(src, (bytes, bytearray)):
        b = bytes(src)
        mime = fmt if fmt and "/" in str(fmt) else _mime_of(b)
        if mime == "application/octet-stream" and fmt:
            mime = f"{kind}/{fmt}"
        return f"data:{mime};base64," + base64.b64encode(b).decode()
    raise StreamlitAPIException(f"Unsupported {kind} data of type {type(src).__name__}")


def _df_html(data):
    try:
        import pandas as pd
        df = data if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        return df.to_html(border=0)
    except Exception:
        return "<pre>" + str(data).replace("<", "&lt;") + "</pre>"


class DeltaGenerator:
    """Something elements can be added to: the page, a column, an expander, a chat message, a placeholder."""

    def __init__(self, target=None, slot=False):
        self._t = target
        self._slot = slot

    def _list(self):
        return self._t if self._t is not None else _stack[-1]

    def _add(self, el):
        lst = self._list()
        if self._slot:
            lst[:] = [el]
        else:
            lst.append(el)
        return el

    def __enter__(self):
        _stack.append(self._list())
        return self

    def __exit__(self, *a):
        _stack.pop()
        return False

    # text
    def markdown(self, body, unsafe_allow_html=False, help=None, **kw):
        self._add({"t": "markdown", "text": str(body), "html": bool(unsafe_allow_html)})
        return self

    def write(self, *args, unsafe_allow_html=False, **kw):
        for a in args:
            if isinstance(a, str):
                self.markdown(a, unsafe_allow_html=unsafe_allow_html)
            elif hasattr(a, "to_html") or isinstance(a, list) and a and isinstance(a[0], dict):
                self._add({"t": "html", "html": _df_html(a)})
            elif isinstance(a, (dict, list)):
                self.json(a)
            elif isinstance(a, BaseException):
                self.exception(a)
            else:
                self._add({"t": "code", "text": repr(a), "lang": ""})
        return self

    def write_stream(self, stream):
        text = "".join(str(x) for x in stream)
        self.markdown(text)
        return text

    def title(self, body, anchor=None, help=None):
        return self._add({"t": "h", "level": 1, "text": str(body)}) and self

    def header(self, body, anchor=None, help=None, divider=False):
        return self._add({"t": "h", "level": 2, "text": str(body)}) and self

    def subheader(self, body, anchor=None, help=None, divider=False):
        return self._add({"t": "h", "level": 3, "text": str(body)}) and self

    def caption(self, body, unsafe_allow_html=False, help=None):
        return self._add({"t": "caption", "text": str(body)}) and self

    def text(self, body, help=None):
        return self._add({"t": "code", "text": str(body), "lang": "plain"}) and self

    def code(self, body, language="python", line_numbers=False, wrap_lines=False):
        return self._add({"t": "code", "text": str(body), "lang": language or ""}) and self

    def json(self, body, expanded=True):
        if isinstance(body, str):
            try:
                body = _json.loads(body)
            except ValueError:
                pass
        return self._add({"t": "code", "text": _json.dumps(body, indent=2, default=str), "lang": "json"}) and self

    def latex(self, body):
        return self._add({"t": "code", "text": str(body), "lang": "latex"}) and self

    def divider(self):
        return self._add({"t": "hr"}) and self

    def _alert(self, kind, body, icon=None):
        return self._add({"t": "alert", "kind": kind, "text": str(body), "icon": icon or ""}) and self

    def success(self, body, icon=None):
        return self._alert("success", body, icon)

    def info(self, body, icon=None):
        return self._alert("info", body, icon)

    def warning(self, body, icon=None):
        return self._alert("warning", body, icon)

    def error(self, body, icon=None):
        return self._alert("error", body, icon)

    def exception(self, e):
        return self._add({"t": "alert", "kind": "error", "text": f"{type(e).__name__}: {e}", "icon": ""}) and self

    def metric(self, label, value, delta=None, **kw):
        return self._add({"t": "metric", "label": str(label), "value": str(value), "delta": "" if delta is None else str(delta)}) and self

    def dataframe(self, data=None, **kw):
        return self._add({"t": "html", "html": _df_html(data)}) and self

    table = dataframe

    def progress(self, value, text=None):
        v = value / 100 if isinstance(value, int) and value > 1 else value
        return DeltaGenerator(self._list(), False) if self._add({"t": "progress", "value": float(v), "text": text or ""}) else self

    # media
    def image(self, image, caption=None, width=None, use_column_width=None, use_container_width=False, clamp=False, channels="RGB", output_format="auto"):
        imgs = image if isinstance(image, (list, tuple)) else [image]
        for i, im in enumerate(imgs):
            cap = caption[i] if isinstance(caption, (list, tuple)) else caption
            self._add({"t": "image", "src": _media(im, "image"), "caption": cap or "", "width": width, "full": bool(use_column_width or use_container_width)})
        return self

    def audio(self, data, format="audio/wav", start_time=0, **kw):
        return self._add({"t": "audio", "src": _media(data, "audio", format)}) and self

    def video(self, data, format="video/mp4", start_time=0, **kw):
        return self._add({"t": "video", "src": _media(data, "video", format)}) and self

    # layouts
    def columns(self, spec, gap="small", vertical_alignment="top", border=False):
        ws = [1] * spec if isinstance(spec, int) else list(spec)
        el = self._add({"t": "columns", "cols": [{"w": w, "c": []} for w in ws]})
        return [DeltaGenerator(c["c"]) for c in el["cols"]]

    def container(self, height=None, border=None, key=None):
        el = self._add({"t": "container", "c": [], "border": bool(border)})
        return DeltaGenerator(el["c"])

    def expander(self, label, expanded=False, icon=None):
        k = _key("expander", label, None)
        el = self._add({"t": "expander", "label": str(label), "open": bool(_R.widgets.get(k, expanded)), "k": k, "c": []})
        return DeltaGenerator(el["c"])

    def tabs(self, labels):
        k = _key("tabs", "|".join(labels), None)
        el = self._add({"t": "tabs", "labels": list(labels), "k": k, "sel": int(_R.widgets.get(k, 0)), "tabs": [[] for _ in labels]})
        return [DeltaGenerator(x) for x in el["tabs"]]

    def empty(self):
        el = self._add({"t": "container", "c": [], "border": False})
        return DeltaGenerator(el["c"], slot=True)

    def chat_message(self, name, avatar=None):
        el = self._add({"t": "chat", "role": str(name), "c": []})
        return DeltaGenerator(el["c"])

    def form(self, key, clear_on_submit=False, border=True):
        el = self._add({"t": "container", "c": [], "border": True})
        return DeltaGenerator(el["c"])

    def popover(self, label, **kw):
        return self.expander(label)

    # widgets
    def button(self, label, key=None, help=None, on_click=None, args=None, kwargs=None, type="secondary", disabled=False, use_container_width=False, icon=None):
        k = _key("button", label, key)
        self._add({"t": "button", "label": str(label), "k": k, "kind": type, "disabled": bool(disabled)})
        hit = _R.event.get("type") == "click" and _R.event.get("key") == k
        if hit and on_click:
            on_click(*(args or ()), **(kwargs or {}))
        return hit

    def form_submit_button(self, label="Submit", **kw):
        return self.button(label, **{k: v for k, v in kw.items() if k in ("key", "help", "on_click", "args", "kwargs", "type", "disabled")})

    def download_button(self, label, data, file_name=None, mime=None, key=None, **kw):
        k = _key("download", label, key)
        b = data.encode() if isinstance(data, str) else bytes(data)
        self._add({"t": "download", "label": str(label), "k": k, "name": file_name or "download", "href": f"data:{mime or 'application/octet-stream'};base64," + base64.b64encode(b).decode()})
        return False

    def _value(self, kind, label, key, default, el):
        k = _key(kind, label, key)
        if key is not None and key in _session()["session"] and k not in _R.widgets:
            v = _session()["session"][key]
        else:
            v = _R.widgets.get(k, default)
        el.update({"k": k, "label": str(label), "value": v})
        self._add(el)
        if key is not None:
            _session()["session"][key] = v
        return v

    def text_input(self, label, value="", max_chars=None, key=None, type="default", help=None, placeholder=None, disabled=False, label_visibility="visible", **kw):
        return self._value("text_input", label, key, value or "", {"t": "text_input", "password": type == "password", "placeholder": placeholder or "", "hide": label_visibility != "visible"})

    def text_area(self, label, value="", height=None, max_chars=None, key=None, help=None, placeholder=None, disabled=False, label_visibility="visible", **kw):
        return self._value("text_area", label, key, value or "", {"t": "text_area", "placeholder": placeholder or "", "hide": label_visibility != "visible"})

    def number_input(self, label, min_value=None, max_value=None, value=None, step=None, key=None, **kw):
        d = value if value is not None else (min_value if min_value is not None else 0)
        v = self._value("number_input", label, key, d, {"t": "number_input", "min": min_value, "max": max_value, "step": step or 1})
        return type(d)(v) if isinstance(d, (int, float)) else v

    def checkbox(self, label, value=False, key=None, **kw):
        return bool(self._value("checkbox", label, key, bool(value), {"t": "checkbox"}))

    toggle = checkbox

    def selectbox(self, label, options, index=0, format_func=str, key=None, placeholder=None, label_visibility="visible", **kw):
        opts = list(options)
        i = self._value("selectbox", label, key and str(key), index, {"t": "selectbox", "options": [str(format_func(o)) for o in opts], "hide": label_visibility != "visible"})
        try:
            return opts[int(i)] if opts and i is not None else None
        except (ValueError, IndexError):
            return opts[0] if opts else None

    def radio(self, label, options, index=0, format_func=str, key=None, horizontal=False, **kw):
        opts = list(options)
        i = self._value("radio", label, key, index, {"t": "radio", "options": [str(format_func(o)) for o in opts]})
        return opts[int(i)] if opts else None

    def multiselect(self, label, options, default=None, format_func=str, key=None, **kw):
        opts = list(options)
        d = [opts.index(x) for x in (default or []) if x in opts]
        idx = self._value("multiselect", label, key, d, {"t": "multiselect", "options": [str(format_func(o)) for o in opts]})
        return [opts[int(i)] for i in idx if int(i) < len(opts)]

    def slider(self, label, min_value=0, max_value=100, value=None, step=None, key=None, **kw):
        d = value if value is not None else min_value
        v = self._value("slider", label, key, d, {"t": "slider", "min": min_value, "max": max_value, "step": step or (1 if isinstance(min_value, int) else 0.01)})
        return type(d)(v) if isinstance(d, (int, float)) else v

    def file_uploader(self, label, type=None, accept_multiple_files=False, key=None, help=None, on_change=None, label_visibility="visible", **kw):
        k = _key("file_uploader", label, key)
        types = [type] if isinstance(type, str) else list(type or [])
        ups = _R.uploads.get(k) or []
        self._add({"t": "file_uploader", "k": k, "label": str(label), "types": types, "multi": bool(accept_multiple_files), "hide": label_visibility != "visible", "files": [{"name": u["name"], "size": u["size"]} for u in ups]})
        files = [UploadedFile(u) for u in ups]
        if key is not None:
            _session()["session"][key] = files if accept_multiple_files else (files[0] if files else None)
        if accept_multiple_files:
            return files
        return files[0] if files else None

    def camera_input(self, label, key=None, **kw):
        self._add({"t": "alert", "kind": "info", "text": f"{label}: MyBTP has no camera access. Use st.file_uploader for images.", "icon": ""})
        return None

    def chat_input(self, placeholder="Your message", key=None, max_chars=None, disabled=False, on_submit=None, **kw):
        k = _key("chat_input", placeholder, key)
        el = {"t": "chat_input", "k": k, "placeholder": str(placeholder), "disabled": bool(disabled)}
        lst = self._list()
        # on the page itself the chat input is pinned to the bottom; inside a column or container it stays inline
        (_R.bottom if lst is _R.root else lst).append(el)
        if _R.event.get("type") == "chat" and _R.event.get("key") == k:
            v = _R.event.get("value") or ""
            if on_submit:
                on_submit()
            return v
        return None


class UploadedFile(io.BytesIO):
    def __init__(self, u):
        super().__init__(base64.b64decode(u.get("b64") or ""))
        self.name = u["name"]
        self.type = u.get("type") or "application/octet-stream"
        self.size = int(u.get("size") or 0)
        self.file_id = u.get("id", "")

    def __repr__(self):
        return f"UploadedFile(file_id='{self.file_id}', name='{self.name}', type='{self.type}', size={self.size})"


class _Spinner:
    def __init__(self, text=""):
        self.text = text

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def spinner(text="In progress...", show_time=False):
    return _Spinner(text)


def status(label, expanded=False, state="running"):
    return _main.expander(label, expanded=expanded)


def set_page_config(page_title=None, page_icon=None, layout="centered", initial_sidebar_state="auto", menu_items=None):
    _R.config = {"title": page_title or "", "icon": page_icon if isinstance(page_icon, str) else "", "layout": layout,
                 "about": ((menu_items or {}).get("About") or (menu_items or {}).get("about") or "")}


def rerun(scope="app"):
    raise RerunException()


experimental_rerun = rerun


def stop():
    raise StopException()


def toast(body, icon=None, duration="short"):
    _R.toasts.append(str(body))


def balloons():
    _R.toasts.append("🎈")


def snow():
    _R.toasts.append("❄️")


def _cache(func=None, **opts):
    def deco(f):
        @functools.wraps(f)
        def w(*a, **kw):
            c = _session()["cache"]
            key = (f.__module__, f.__qualname__, repr(a), repr(sorted(kw.items())))
            if key not in c:
                c[key] = f(*a, **kw)
            return c[key]
        w.clear = lambda: _session()["cache"].clear()
        return w
    return deco(func) if callable(func) else deco


cache_resource = _cache
cache_data = _cache
cache = _cache
experimental_singleton = _cache
experimental_memo = _cache


class _Secrets(dict):
    def __getattr__(self, k):
        try:
            return self[k]
        except KeyError:
            raise AttributeError(k) from None


secrets = _Secrets()


class _Sidebar(DeltaGenerator):
    def _list(self):
        return _R.sidebar


_main = DeltaGenerator()
sidebar = _Sidebar()

for _n in ("markdown", "write", "write_stream", "title", "header", "subheader", "caption", "text", "code", "json", "latex", "divider",
           "success", "info", "warning", "error", "exception", "metric", "dataframe", "table", "progress", "image", "audio", "video",
           "columns", "container", "expander", "tabs", "empty", "chat_message", "form", "popover", "button", "form_submit_button",
           "download_button", "text_input", "text_area", "number_input", "checkbox", "toggle", "selectbox", "radio", "multiselect",
           "slider", "file_uploader", "camera_input", "chat_input"):
    globals()[_n] = getattr(_main, _n)
