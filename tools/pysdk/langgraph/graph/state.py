import copy
import inspect
import typing

from ..config import writers
from ..errors import GraphRecursionError, InvalidUpdateError

START = "__start__"
END = "__end__"


def _reducers(schema):
    out = {}
    try:
        hints = typing.get_type_hints(schema, include_extras=True)
    except Exception:
        hints = getattr(schema, "__annotations__", {})
    for k, t in hints.items():
        meta = getattr(t, "__metadata__", None)
        out[k] = meta[-1] if meta and callable(meta[-1]) else None
    return out


class _Graph:
    def __init__(self, nodes, edges, cond):
        self.nodes, self.edges, self.cond = nodes, edges, cond

    def draw_mermaid(self):
        lines = ["---", "config:", "  flowchart:", "    curve: linear", "---", "graph TD;"]
        lines.append(f"\t{START}([<p>{START}</p>]):::first")
        for n in self.nodes:
            lines.append(f"\t{n}({n})")
        lines.append(f"\t{END}([<p>{END}</p>]):::last")
        for a, b in self.edges:
            lines.append(f"\t{a} --> {b};")
        for a, (fn, pm) in self.cond.items():
            for k, b in (pm.items() if isinstance(pm, dict) else [(x, x) for x in (pm or [END])]):
                lines.append(f"\t{a} -. &nbsp;{k}&nbsp; .-> {b};")
        lines += ["\tclassDef default fill:#f2f0ff,line-height:1.2", "\tclassDef first fill-opacity:0", "\tclassDef last fill:#bfb6fc"]
        return "\n".join(lines)

    def draw_ascii(self):
        return self.draw_mermaid()

    def print_ascii(self):
        print(self.draw_mermaid())


class StateGraph:
    def __init__(self, state_schema=dict, config_schema=None, **kw):
        self.schema = state_schema
        self.reducers = _reducers(state_schema) if state_schema is not dict else {}
        self.nodes, self.edges, self.cond = {}, [], {}

    def add_node(self, node, action=None, **kw):
        if action is None:
            action, node = node, getattr(node, "__name__", str(node))
        if node in self.nodes:
            raise ValueError(f"Node `{node}` already present.")
        self.nodes[node] = action
        return self

    def add_edge(self, start_key, end_key):
        for s in (start_key if isinstance(start_key, (list, tuple)) else [start_key]):
            self.edges.append((s, end_key))
        return self

    def add_conditional_edges(self, source, path, path_map=None):
        self.cond[source] = (path, path_map)
        return self

    def set_entry_point(self, key):
        return self.add_edge(START, key)

    def set_finish_point(self, key):
        return self.add_edge(key, END)

    def add_sequence(self, nodes):
        prev = None
        for n in nodes:
            self.add_node(n)
            name = getattr(n, "__name__", n) if callable(n) else n
            if prev:
                self.add_edge(prev, name)
            prev = name
        return self

    def compile(self, checkpointer=None, **kw):
        if not any(a == START for a, _ in self.edges) and START not in self.cond:
            raise ValueError("Graph must have an entrypoint: add at least one edge from START to another node")
        for a, b in self.edges:
            for n in (a, b):
                if n not in (START, END) and n not in self.nodes:
                    raise ValueError(f"Found edge with unknown node '{n}'")
        return CompiledStateGraph(self, checkpointer)


class CompiledStateGraph:
    def __init__(self, g, checkpointer=None):
        self.g, self.checkpointer = g, checkpointer

    def get_graph(self, **kw):
        return _Graph(list(self.g.nodes), self.g.edges, self.g.cond)

    def _merge(self, state, update):
        if update is None:
            return state
        if not isinstance(update, dict):
            raise InvalidUpdateError(f"Expected dict, got {update!r}")
        for k, v in update.items():
            r = self.g.reducers.get(k)
            state[k] = r(state.get(k, [] if r else None), v) if r and k in state else (r([], v) if r else v)
        return state

    def _next(self, node, state):
        out = [b for a, b in self.g.edges if a == node]
        if node in self.g.cond:
            fn, pm = self.g.cond[node]
            r = fn(state)
            for x in (r if isinstance(r, list) else [r]):
                out.append(pm[x] if isinstance(pm, dict) else x)
        return out

    def _call(self, fn, state, config):
        try:
            n = len(inspect.signature(fn).parameters)
        except (TypeError, ValueError):
            n = 1
        if hasattr(fn, "invoke") and not inspect.isfunction(fn):
            return fn.invoke(state, config)
        return fn(state, config) if n >= 2 else fn(state)

    def _run(self, input, config=None):
        """Runs the nodes and tells what happens: ("values", state) at the start and after each step, and for each node ("custom", data),
        ("messages", (piece of a message, about)) and ("updates", {node: update}). ("await", coroutine) is an asynchronous node."""
        from langchain_core.language_models import listeners, pieces_of
        config = config or {}
        tid = ((config.get("configurable") or {}).get("thread_id"))
        state = {}
        if self.checkpointer is not None and tid is not None:
            state = copy.copy(self.checkpointer.storage.get(tid, {}))
        state = self._merge(state, input)
        yield "values", dict(state)
        frontier = self._next(START, state)
        steps = 0
        limit = config.get("recursion_limit", 25)
        while frontier:
            frontier = [n for n in frontier if n != END]
            if not frontier:
                break
            steps += 1
            if steps > limit:
                raise GraphRecursionError(f"Recursion limit of {limit} reached without hitting a stop condition. "
                                          "You can increase the limit by setting the `recursion_limit` config key.")
            nxt = []
            updates = []
            for n in dict.fromkeys(frontier):
                if n not in self.g.nodes:
                    raise ValueError(f"Node '{n}' not found")
                heard, written = [], []
                listeners.append(heard)
                writers.append(written)
                try:
                    up = self._call(self.g.nodes[n], dict(state), config)
                    if inspect.isawaitable(up):
                        up = yield "await", (n, up)
                finally:
                    listeners[:] = [x for x in listeners if x is not heard]
                    writers[:] = [x for x in writers if x is not written]
                updates.append((n, up))
                about = {"langgraph_step": steps, "langgraph_node": n, "langgraph_triggers": (f"branch:to:{n}",), "langgraph_path": ("__pregel_pull", n)}
                new = up.get("messages") if isinstance(up, dict) else None
                own = [m for m in (new if isinstance(new, list) else [new] if new else []) if hasattr(m, "type") and not any(m is h for h in heard)]
                for data in written:
                    yield "custom", data
                for message in heard + own:
                    for piece in pieces_of(message):
                        yield "messages", (piece, about)
            for n, up in updates:
                state = self._merge(state, up)
                yield "updates", {n: up}
            yield "values", dict(state)
            for n, _ in updates:
                nxt += self._next(n, state)
            frontier = nxt
        if self.checkpointer is not None and tid is not None:
            self.checkpointer.storage[tid] = dict(state)
        self._last = state

    def _events(self, input, config):
        for kind, data in self._run(input, config):
            if kind == "await":
                node, waiting = data
                waiting.close()
                raise TypeError(f'No synchronous function provided to "{node}".\nEither initialize with a synchronous function or invoke via the async API '
                                "(ainvoke, astream, etc.)")
            yield kind, data

    async def _aevents(self, input, config):
        run, back = self._run(input, config), None
        while True:
            try:
                kind, data = run.send(back)
            except StopIteration:
                return
            back = await data[1] if kind == "await" else None
            if kind != "await":
                yield kind, data

    @staticmethod
    def _wanted(modes):
        """What to give for an event: the data alone for one mode, with a list of modes a pair (mode, data)."""
        known = ("values", "updates", "messages", "custom")
        for m in [modes] if isinstance(modes, str) else modes:
            if m not in known:
                raise ValueError(f"Invalid stream mode: {m}. Use one of {', '.join(known)}.")
        return lambda kind, data: ([data] if kind == modes else []) if isinstance(modes, str) else [(kind, data)] if kind in modes else []

    def invoke(self, input, config=None, **kw):
        for _ in self._events(input, config):
            pass
        return self._last

    async def ainvoke(self, input, config=None, **kw):
        async for _ in self._aevents(input, config):
            pass
        return self._last

    def stream(self, input, config=None, *, stream_mode="updates", **kw):
        """updates: what each node has changed. values: the whole state at the start and after each step. messages: the words of the
        answers, each with the node that it comes from. custom: what a node writes with get_stream_writer()."""
        wanted = self._wanted(stream_mode)
        for event in self._events(input, config):
            yield from wanted(*event)

    async def astream(self, input, config=None, *, stream_mode="updates", **kw):
        wanted = self._wanted(stream_mode)
        async for event in self._aevents(input, config):
            for x in wanted(*event):
                yield x

    def get_state(self, config):
        tid = ((config or {}).get("configurable") or {}).get("thread_id")
        return type("StateSnapshot", (), {"values": dict((self.checkpointer.storage if self.checkpointer else {}).get(tid, {})), "next": ()})()
