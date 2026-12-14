"""LCEL: a | b | c, dicts as parallel steps, RunnablePassthrough, RunnableLambda."""


class Runnable:
    name = None

    def invoke(self, input, config=None, **kw):
        raise NotImplementedError

    def batch(self, inputs, config=None, **kw):
        return [self.invoke(i, config) for i in inputs]

    def stream(self, input, config=None, **kw):
        yield self.invoke(input, config)

    async def ainvoke(self, input, config=None, **kw):
        return self.invoke(input, config)

    def __or__(self, other):
        return RunnableSequence(self, coerce(other))

    def __ror__(self, other):
        return RunnableSequence(coerce(other), self)

    def pipe(self, *others):
        r = self
        for o in others:
            r = r | o
        return r

    def assign(self, **kw):
        return self | RunnablePassthrough.assign(**kw)


class RunnableSequence(Runnable):
    def __init__(self, *steps):
        self.steps = []
        for s in steps:
            self.steps += s.steps if isinstance(s, RunnableSequence) else [s]

    def invoke(self, input, config=None, **kw):
        for s in self.steps:
            input = s.invoke(input, config)
        return input

    def stream(self, input, config=None, **kw):
        for s in self.steps[:-1]:
            input = s.invoke(input, config)
        yield from self.steps[-1].stream(input, config)

    def __repr__(self):
        return " | ".join(type(s).__name__ for s in self.steps)


class RunnableLambda(Runnable):
    def __init__(self, func, name=None):
        self.func = func
        self.name = name or getattr(func, "__name__", "lambda")

    def invoke(self, input, config=None, **kw):
        return self.func(input)


class RunnableParallel(Runnable):
    def __init__(self, steps=None, **kw):
        self.steps = {k: coerce(v) for k, v in dict(steps or {}, **kw).items()}

    def invoke(self, input, config=None, **kw):
        return {k: v.invoke(input, config) for k, v in self.steps.items()}


class RunnablePassthrough(Runnable):
    def invoke(self, input, config=None, **kw):
        return input

    @staticmethod
    def assign(**kw):
        par = RunnableParallel(kw)

        class _Assign(Runnable):
            def invoke(self, input, config=None, **k):
                out = dict(input)
                out.update(par.invoke(input, config))
                return out
        return _Assign()


def coerce(x):
    if isinstance(x, Runnable):
        return x
    if isinstance(x, dict):
        return RunnableParallel(x)
    if callable(x):
        return RunnableLambda(x)
    raise TypeError(f"Expected a Runnable, callable or dict, got {type(x).__name__}")


RunnableConfig = dict
