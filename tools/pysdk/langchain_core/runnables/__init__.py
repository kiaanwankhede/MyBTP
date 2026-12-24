"""LCEL, the building blocks of a chain: a | b | c, dictionaries as parallel steps, functions as steps. Every step has invoke, batch
and stream, and the same with an a in front for asyncio."""
import asyncio
import inspect

from ..utils.steps import last_of
from .config import RunnableConfig, merge_configs


class Runnable:
    name = None

    def invoke(self, input, config=None, **kw):
        raise NotImplementedError

    async def ainvoke(self, input, config=None, **kw):
        return self.invoke(input, config, **kw)

    def batch(self, inputs, config=None, *, return_exceptions=False, **kw):
        out = []
        for i, x in enumerate(inputs):
            try:
                out.append(self.invoke(x, config[i] if isinstance(config, list) else config, **kw))
            except Exception as e:
                if not return_exceptions:
                    raise
                out.append(e)
        return out

    async def abatch(self, inputs, config=None, *, return_exceptions=False, **kw):
        jobs = [self.ainvoke(x, config[i] if isinstance(config, list) else config, **kw) for i, x in enumerate(inputs)]
        return await asyncio.gather(*jobs, return_exceptions=return_exceptions)

    def stream(self, input, config=None, **kw):
        yield self.invoke(input, config, **kw)

    async def astream(self, input, config=None, **kw):
        if type(self).ainvoke is not Runnable.ainvoke and type(self).stream is Runnable.stream:
            yield await self.ainvoke(input, config, **kw)
            return
        for x in self.stream(input, config, **kw):
            yield x

    def transform(self, pieces, config=None, **kw):
        """The end of a chain gets the pieces of the step before. A step that needs the whole value adds them up first."""
        yield from self.stream(last_of(pieces), config, **kw)

    def __or__(self, other):
        return RunnableSequence(self, coerce(other))

    def __ror__(self, other):
        return RunnableSequence(coerce(other), self)

    def pipe(self, *others, name=None):
        out = self
        for o in others:
            out = out | o
        return out

    def assign(self, **kw):
        return self | RunnablePassthrough.assign(**kw)

    def pick(self, keys):
        return self | RunnableLambda(lambda d: d[keys] if isinstance(keys, str) else {k: d[k] for k in keys})

    def bind(self, **kw):
        """The same step with further arguments for every call, for example stop=["\\n"]."""
        return RunnableBinding(self, kw)

    def with_config(self, config=None, **kw):
        return RunnableBinding(self, {}, {**(config or {}), **kw})

    def with_retry(self, *, retry_if_exception_type=(Exception,), stop_after_attempt=3, wait_exponential_jitter=True, **_):
        return RunnableRetry(self, retry_if_exception_type, stop_after_attempt)

    def with_fallbacks(self, fallbacks, *, exceptions_to_handle=(Exception,)):
        return RunnableWithFallbacks(self, fallbacks, exceptions_to_handle)


class RunnableSequence(Runnable):
    def __init__(self, *steps):
        self.steps = []
        for s in steps:
            self.steps += s.steps if isinstance(s, RunnableSequence) else [coerce(s)]

    first = property(lambda self: self.steps[0])
    middle = property(lambda self: self.steps[1:-1])
    last = property(lambda self: self.steps[-1])

    def invoke(self, input, config=None, **kw):
        for i, s in enumerate(self.steps):
            input = s.invoke(input, config, **(kw if i == 0 else {}))
        return input

    async def ainvoke(self, input, config=None, **kw):
        for i, s in enumerate(self.steps):
            input = await s.ainvoke(input, config, **(kw if i == 0 else {}))
        return input

    def stream(self, input, config=None, **kw):
        """The model gives its answer in pieces, and parsers pass them on."""
        streaming = next((i for i, s in enumerate(self.steps) if getattr(s, "streams", False)), len(self.steps) - 1)
        for s in self.steps[:streaming]:
            input = s.invoke(input, config)
        pieces = self.steps[streaming].stream(input, config, **kw)
        for s in self.steps[streaming + 1:]:
            pieces = s.transform(pieces, config)
        yield from pieces

    async def astream(self, input, config=None, **kw):
        for x in self.stream(input, config, **kw):
            yield x

    def __repr__(self):
        return "\n| ".join(repr(s) for s in self.steps)


class RunnableLambda(Runnable):
    """A function as a step. It may want the configuration (a parameter config), be asynchronous, or return the next step."""

    def __init__(self, func, afunc=None, name=None):
        if not callable(func):
            raise TypeError(f"Expected a callable type for `func`.Instead got an unsupported type: {type(func)}")
        self.func, self.afunc = (None, func) if inspect.iscoroutinefunction(func) else (func, afunc)
        self.name = name or getattr(func, "__name__", "RunnableLambda")

    @staticmethod
    def _args(func, input, config):
        try:
            wants = "config" in inspect.signature(func).parameters
        except (TypeError, ValueError):
            wants = False
        return (input,), {"config": config or {}} if wants else {}

    def invoke(self, input, config=None, **kw):
        if self.func is None:
            raise TypeError("Cannot invoke a coroutine function synchronously.Use `ainvoke` instead.")
        args, more = self._args(self.func, input, config)
        out = self.func(*args, **more, **kw)
        if inspect.isgenerator(out):
            out = last_of(out)
        return out.invoke(input, config) if isinstance(out, Runnable) else out

    async def ainvoke(self, input, config=None, **kw):
        if self.afunc is None:
            return self.invoke(input, config, **kw)
        args, more = self._args(self.afunc, input, config)
        out = await self.afunc(*args, **more, **kw)
        return await out.ainvoke(input, config) if isinstance(out, Runnable) else out

    def __repr__(self):
        return f"RunnableLambda({self.name if self.name != '<lambda>' else 'lambda'})"


class RunnableGenerator(RunnableLambda):
    """A function that takes and gives pieces: def f(pieces): for p in pieces: yield p.upper()"""

    def transform(self, pieces, config=None, **kw):
        yield from self.func(pieces)

    def invoke(self, input, config=None, **kw):
        return last_of(self.func(iter([input])))


class RunnableParallel(Runnable):
    """Several steps with the same input: a dictionary with the result of each."""

    def __init__(self, steps__=None, **kw):
        self.steps__ = {k: coerce(v) for k, v in dict(steps__ or {}, **kw).items()}

    def invoke(self, input, config=None, **kw):
        return {k: v.invoke(input, config) for k, v in self.steps__.items()}

    async def ainvoke(self, input, config=None, **kw):
        done = await asyncio.gather(*(v.ainvoke(input, config) for v in self.steps__.values()))
        return dict(zip(self.steps__, done))

    def __repr__(self):
        return "{\n  " + ",\n  ".join(f"{k}: {v!r}" for k, v in self.steps__.items()) + "\n}"


RunnableMap = RunnableParallel


class RunnablePassthrough(Runnable):
    """Gives its input on. func: is called with the input. assign: adds keys to a dictionary."""

    def __init__(self, func=None, **_):
        self.func = func

    def invoke(self, input, config=None, **kw):
        if self.func:
            self.func(input)
        return input

    def transform(self, pieces, config=None, **kw):
        yield from pieces

    @classmethod
    def assign(cls, **kw):
        return RunnableAssign(RunnableParallel(kw))

    def __repr__(self):
        return "RunnablePassthrough()"


class RunnableAssign(Runnable):
    def __init__(self, mapper):
        self.mapper = mapper

    @staticmethod
    def _check(input):
        if not isinstance(input, dict):
            raise ValueError("The input to RunnablePassthrough.assign() must be a dict.")

    def invoke(self, input, config=None, **kw):
        self._check(input)
        return {**input, **self.mapper.invoke(input, config)}

    async def ainvoke(self, input, config=None, **kw):
        self._check(input)
        return {**input, **await self.mapper.ainvoke(input, config)}

    def __repr__(self):
        return f"RunnableAssign(mapper={self.mapper!r})"


class RunnablePick(Runnable):
    def __init__(self, keys):
        self.keys = keys

    def invoke(self, input, config=None, **kw):
        return input.get(self.keys) if isinstance(self.keys, str) else {k: input[k] for k in self.keys if k in input}


class RunnableBranch(Runnable):
    """RunnableBranch((condition, step), (condition, step), default): the first condition that holds decides."""

    def __init__(self, *branches):
        if len(branches) < 2:
            raise ValueError("RunnableBranch requires at least two branches")
        self.branches, self.default = [(coerce(c), coerce(r)) for c, r in branches[:-1]], coerce(branches[-1])

    def invoke(self, input, config=None, **kw):
        step = next((r for c, r in self.branches if c.invoke(input, config)), self.default)
        return step.invoke(input, config)


class RunnableBinding(Runnable):
    def __init__(self, bound, kwargs=None, config=None):
        self.bound, self.kwargs, self.config = bound, dict(kwargs or {}), dict(config or {})
        self.streams = getattr(bound, "streams", False)

    def invoke(self, input, config=None, **kw):
        return self.bound.invoke(input, merge_configs(self.config, config), **{**self.kwargs, **kw})

    async def ainvoke(self, input, config=None, **kw):
        return await self.bound.ainvoke(input, merge_configs(self.config, config), **{**self.kwargs, **kw})

    def stream(self, input, config=None, **kw):
        yield from self.bound.stream(input, merge_configs(self.config, config), **{**self.kwargs, **kw})

    async def astream(self, input, config=None, **kw):
        async for x in self.bound.astream(input, merge_configs(self.config, config), **{**self.kwargs, **kw}):
            yield x

    def __getattr__(self, name):
        return getattr(self.__dict__["bound"], name)

    def __repr__(self):
        return f"RunnableBinding(bound={self.bound!r}, kwargs={self.kwargs!r}, config={self.config!r})"


class RunnableRetry(Runnable):
    def __init__(self, bound, exceptions, attempts):
        self.bound, self.exceptions, self.attempts = bound, tuple(exceptions), attempts

    def invoke(self, input, config=None, **kw):
        for left in range(self.attempts - 1, -1, -1):
            try:
                return self.bound.invoke(input, config, **kw)
            except self.exceptions:
                if not left:
                    raise


class RunnableWithFallbacks(Runnable):
    """When the step fails, the next one gets the same input."""

    def __init__(self, runnable, fallbacks, exceptions_to_handle=(Exception,)):
        self.runnable, self.fallbacks, self.exceptions_to_handle = runnable, list(fallbacks), tuple(exceptions_to_handle)

    def invoke(self, input, config=None, **kw):
        first = None
        for step in [self.runnable, *self.fallbacks]:
            try:
                return step.invoke(input, config, **kw)
            except self.exceptions_to_handle as e:
                first = first or e
        raise first


def chain(func):
    """@chain makes a step of a function."""
    return RunnableLambda(func)


def coerce(x):
    if isinstance(x, Runnable):
        return x
    if isinstance(x, dict):
        return RunnableParallel(x)
    if inspect.isgeneratorfunction(x):
        return RunnableGenerator(x)
    if callable(x):
        return RunnableLambda(x)
    raise TypeError(f"Expected a Runnable, callable or dict.Instead got an unsupported type: {type(x)}")


def __getattr__(name):
    if name in ("RunnableWithMessageHistory",):  # it needs the messages, which are not loaded for a plain chain
        from .history import RunnableWithMessageHistory
        return RunnableWithMessageHistory
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
