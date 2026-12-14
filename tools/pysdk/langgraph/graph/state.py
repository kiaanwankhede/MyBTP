import copy
import typing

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
        import inspect
        try:
            n = len(inspect.signature(fn).parameters)
        except (TypeError, ValueError):
            n = 1
        if hasattr(fn, "invoke") and not inspect.isfunction(fn):
            return fn.invoke(state, config)
        return fn(state, config) if n >= 2 else fn(state)

    def _run(self, input, config=None):
        config = config or {}
        tid = ((config.get("configurable") or {}).get("thread_id"))
        state = {}
        if self.checkpointer is not None and tid is not None:
            state = copy.copy(self.checkpointer.storage.get(tid, {}))
        state = self._merge(state, input)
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
                up = self._call(self.g.nodes[n], dict(state), config)
                updates.append((n, up))
            for n, up in updates:
                state = self._merge(state, up)
                yield n, up, dict(state)
            for n, _ in updates:
                nxt += self._next(n, state)
            frontier = nxt
        if self.checkpointer is not None and tid is not None:
            self.checkpointer.storage[tid] = dict(state)
        self._last = state

    def invoke(self, input, config=None, **kw):
        state = dict(input) if isinstance(input, dict) else {}
        for _ in self._run(input, config):
            pass
        return getattr(self, "_last", state)

    def stream(self, input, config=None, stream_mode="updates", **kw):
        for n, up, st in self._run(input, config):
            yield st if stream_mode == "values" else {n: up}

    def get_state(self, config):
        tid = ((config or {}).get("configurable") or {}).get("thread_id")
        return type("StateSnapshot", (), {"values": dict((self.checkpointer.storage if self.checkpointer else {}).get(tid, {}))})()
