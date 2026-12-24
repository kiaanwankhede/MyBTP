"""Data classes of the practice SDK: fields with types that are checked when an object is made.

SAP's SDK uses pydantic for this. Loading pydantic takes a few seconds in every notebook, so this small module does the part
that the classes of the SDK need, by the same rules and in the same words: keyword arguments only, required fields, no unknown
names, strings for enums, objects from dictionaries, model_dump() and model_dump_json().
"""
import collections.abc
import copy
import enum
import json
import sys
import types
import typing

DOCS = "https://errors.pydantic.dev/2.12/v/"
NOTHING = object()


class Field:
    """A field with more than a default: another name in JSON (alias), a factory for the default, exclude = not in the JSON."""

    def __init__(self, default=NOTHING, alias=None, factory=None, exclude=False):
        self.default, self.alias, self.factory, self.exclude = default, alias, factory, exclude


def _shown(v):
    r = repr(v)
    return r if len(r) <= 50 else r[:25] + "..." + r[-24:]


class ValidationError(ValueError):
    """Values that do not fit. The title is the class, errors() has one entry for each problem."""

    def __init__(self, title, problems):
        self.title, self._problems = title, problems
        lines = [f"{len(problems)} validation error{'s' if len(problems) > 1 else ''} for {title}"]
        for p in problems:
            if p["loc"]:
                lines.append(".".join(str(x) for x in p["loc"]))
            lines.append(f"  {p['msg']} [type={p['type']}, input_value={_shown(p['input'])}, input_type={type(p['input']).__name__}]")
            lines.append(f"    For further information visit {DOCS}{p['type']}")
        super().__init__("\n".join(lines))

    def errors(self, **_):
        return [{k: v for k, v in p.items() if k != "ctx"} for p in self._problems]

    def error_count(self):
        return len(self._problems)


def _fail(title, problems):
    core = sys.modules.get("pydantic_core")
    if core:  # the notebook uses pydantic: raise its own class, so that "except ValidationError" catches it
        raise core.ValidationError.from_exception_data(title, [{k: p[k] for k in ("type", "loc", "input", "ctx") if k in p} for p in problems])
    raise ValidationError(title, problems)


def _problem(problems, kind, loc, msg, value, **ctx):
    problems.append(dict({"type": kind, "loc": loc, "msg": msg, "input": value}, **({"ctx": ctx} if ctx else {})))


def _members(t):
    """The types of a Union, without None; None for another type."""
    return [a for a in typing.get_args(t) if a is not type(None)] if typing.get_origin(t) in (typing.Union, types.UnionType) else None


def _tag(t):
    """The name of a member of a Union in the place of an error, for example content.list[TextPart]."""
    many = _members(t)
    if many:
        return f"union[{','.join(_tag(m) for m in many)}]" if len(many) > 1 else _tag(many[0])
    origin = typing.get_origin(t)
    if origin is typing.Literal:
        return f"literal[{','.join(repr(a) for a in typing.get_args(t))}]"
    if origin in (list, dict):
        return f"{origin.__name__}[{','.join(_tag(a) for a in typing.get_args(t))}]"
    return "any" if t is typing.Any else getattr(t, "__name__", str(t))


def _is(v, t):
    """Does the value fit without any conversion?"""
    if t is typing.Any:
        return True
    many = _members(t)
    if many is not None:
        return any(_is(v, m) for m in many)
    origin = typing.get_origin(t)
    if origin is typing.Literal:
        return any(a == v and type(a) is type(v) for a in typing.get_args(t))
    if origin is list:
        item = typing.get_args(t)[0]  # the first check is a fast one for long lists, for example a vector
        return isinstance(v, list) and (all(type(x) is item for x in v) or all(_is(x, item) for x in v))
    if origin is dict or t is dict:
        return isinstance(v, dict)
    if t in (typing.Callable, collections.abc.Callable) or origin is collections.abc.Callable:
        return callable(v)
    if t is int or t is float:
        return isinstance(v, t) and not isinstance(v, bool)
    return isinstance(v, t)


def _either(names):
    return " or ".join([", ".join(names[:-1]), names[-1]] if len(names) > 1 else names)


def convert(v, t, loc, problems):
    """The value as the type t wants it. Problems go to the list."""
    if typing.get_origin(t) is typing.Literal:
        for a in typing.get_args(t):
            if a == v:
                return a
        names = _either([repr(a) for a in typing.get_args(t)])
        _problem(problems, "literal_error", loc, f"Input should be {names}", v, expected=names)
        return v
    if _is(v, t):
        return list(v) if isinstance(v, list) else v
    many = _members(t)
    if many is not None:
        if v is None and type(None) in typing.get_args(t):
            return None
        if len(many) == 1:
            return convert(v, many[0], loc, problems)
        for m in many:
            if _is(v, m):
                return convert(v, m, loc, problems)
        found = []
        for m in many:
            mine = []
            x = convert(v, m, loc + (_tag(m),), mine)
            if not mine:
                return x
            found += mine
        problems += found
        return v
    origin = typing.get_origin(t)
    if origin is list or t is list:
        if not isinstance(v, (list, tuple)):
            _problem(problems, "list_type", loc, "Input should be a valid list", v)
            return v
        item = (typing.get_args(t) or (typing.Any,))[0]
        return [convert(x, item, loc + (i,), problems) for i, x in enumerate(v)]
    if origin is dict or t is dict:
        _problem(problems, "dict_type", loc, "Input should be a valid dictionary", v)
        return v
    if t in (typing.Callable, collections.abc.Callable) or origin is collections.abc.Callable:
        _problem(problems, "callable_type", loc, "Input should be callable", v)
        return v
    if isinstance(t, type) and issubclass(t, Model):
        if isinstance(v, dict):
            return t._build(v, loc, problems)
        _problem(problems, "model_type", loc, f"Input should be a valid dictionary or instance of {t.__name__}", v, class_name=t.__name__)
        return v
    if isinstance(t, type) and issubclass(t, enum.Enum):
        try:
            return t(int(v) if issubclass(t, int) and isinstance(v, str) else v)
        except ValueError:
            names = _either([repr(x.value) for x in t])
            _problem(problems, "enum", loc, f"Input should be {names}", v, expected=names)
            return v
    return _simple(v, t, loc, problems)


def _simple(v, t, loc, problems):
    if t is str:
        _problem(problems, "string_type", loc, "Input should be a valid string", v)
    elif t is bool:
        if v in (0, 1) and isinstance(v, (int, float)):
            return bool(v)
        if isinstance(v, str) and v.lower() in ("true", "false", "yes", "no", "on", "off", "1", "0"):
            return v.lower() in ("true", "yes", "on", "1")
        if isinstance(v, (str, int)):
            _problem(problems, "bool_parsing", loc, "Input should be a valid boolean, unable to interpret input", v)
        else:
            _problem(problems, "bool_type", loc, "Input should be a valid boolean", v)
    elif t in (int, float):
        what = "integer" if t is int else "number"
        if isinstance(v, bool) or (t is float and isinstance(v, int)):
            return t(v)
        if isinstance(v, float):
            if v == int(v):
                return int(v)
            _problem(problems, "int_from_float", loc, "Input should be a valid integer, got a number with a fractional part", v)
        elif isinstance(v, str):
            try:
                return t(v)
            except ValueError:
                _problem(problems, f"{t.__name__}_parsing", loc, f"Input should be a valid {what}, unable to parse string as {'an' if t is int else 'a'} {what}", v)
        else:
            _problem(problems, f"{t.__name__}_type", loc, f"Input should be a valid {what}", v)
    else:
        _problem(problems, "is_instance_of", loc, f"Input should be an instance of {t.__name__}", v, **{"class": t.__name__})
    return v


def plain(v, **how):
    """The value for JSON."""
    if isinstance(v, Model):
        return v.model_dump(**how)
    if isinstance(v, enum.Enum):
        return v.value
    if hasattr(v, "to_dict") and not isinstance(v, type):
        return v.to_dict()
    if isinstance(v, (list, tuple)):
        return [plain(x, **how) for x in v]
    if isinstance(v, dict):
        return {k: plain(x, **how) for k, x in v.items()}
    return v


class Model:
    """A class whose annotations are its fields."""
    extra = "forbid"  # names without a field: refused, kept with "allow", or left out with "ignore"

    def __init__(self, *args, **data):
        if args:
            raise TypeError(f"BaseModel.__init__() takes 1 positional argument but {len(args) + 1} were given")
        problems = []
        self._fill(data, (), problems)
        if problems:
            _fail(type(self).__name__, problems)

    @classmethod
    def _build(cls, data, loc, problems):
        self = cls.__new__(cls)
        self._fill(data, loc, problems)
        return self

    @classmethod
    def _fields(cls):
        """Name of each field -> its type and its Field."""
        if "_field_map" not in cls.__dict__:
            hints = typing.get_type_hints(cls)
            defaults = {k: getattr(cls, k, NOTHING) for k in hints}
            cls._field_map = {k: (t, defaults[k] if isinstance(defaults[k], Field) else Field(defaults[k])) for k, t in hints.items()}
        return cls._field_map

    def _fill(self, data, loc, problems):
        before = len(problems)
        try:
            given = self.prepare(dict(data))
        except ValueError as e:
            _problem(problems, "value_error", loc, f"Value error, {e}", data, error=e)
            return
        out, used = {}, set()
        for name, (t, field) in self._fields().items():
            key = field.alias if field.alias in given else name
            if key in given:
                used.add(key)
                out[name] = convert(given[key], t, loc + (key,), problems)
            elif field.factory:
                out[name] = field.factory()
            elif field.default is not NOTHING:
                out[name] = copy.copy(field.default)
            else:
                _problem(problems, "missing", loc + (field.alias or name,), "Field required", data)
        for key in given:
            if key not in used:
                if self.extra == "allow":
                    out[key] = given[key]
                elif self.extra == "forbid":
                    _problem(problems, "extra_forbidden", loc + (key,), "Extra inputs are not permitted", given[key])
        self.__dict__.update(out)
        if len(problems) == before:
            try:
                self.check()
            except ValueError as e:
                _problem(problems, "value_error", loc, f"Value error, {e}", data, error=e)

    def prepare(self, data):
        """For subclasses: change the given values before they are read."""
        return data

    def check(self):
        """For subclasses: raise ValueError when the fields do not fit together."""

    def __setattr__(self, name, value):
        if name not in self._fields() and self.extra != "allow":
            raise ValueError(f'"{type(self).__name__}" object has no field "{name}"')
        self.__dict__[name] = value

    def __eq__(self, other):
        return type(self) is type(other) and self.__dict__ == other.__dict__

    def __iter__(self):
        yield from self.__dict__.items()

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{k}={v!r}' for k, v in self.__dict__.items())})"

    def __str__(self):
        return " ".join(f"{k}={v!r}" for k, v in self.__dict__.items())

    def model_dump(self, *, by_alias=True, exclude_none=True, exclude=None, **_):
        out = {}
        for name, v in self.__dict__.items():
            field = self._fields().get(name, (None, Field()))[1]
            if field.exclude or name in (exclude or ()) or (v is None and exclude_none):
                continue
            out[field.alias if by_alias and field.alias else name] = plain(v, by_alias=by_alias, exclude_none=exclude_none)
        return out

    def model_dump_json(self, *, indent=None, **how):
        return json.dumps(self.model_dump(**how), indent=indent, ensure_ascii=False, separators=None if indent else (",", ":"))

    def model_copy(self, *, update=None, deep=False):
        new = copy.deepcopy(self) if deep else copy.copy(self)
        new.__dict__.update(update or {})
        return new

    @classmethod
    def model_validate(cls, obj, **_):
        if isinstance(obj, cls):
            return obj
        if not isinstance(obj, dict):
            _fail(cls.__name__, [{"type": "model_type", "loc": (), "msg": f"Input should be a valid dictionary or instance of {cls.__name__}", "input": obj, "ctx": {"class_name": cls.__name__}}])
        return cls(**obj)

    @classmethod
    def model_validate_json(cls, text, **_):
        return cls.model_validate(json.loads(text))

    def to_dict(self):
        return self.model_dump()
