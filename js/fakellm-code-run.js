/* A small Python for the practice chat. It runs a short program that a person has pasted, so that the chat can say
   what it prints, what a function returns and where it ends with an error.
   It knows the core language and a few modules. Nothing goes out: no network, no real Python, and files exist only
   in opt.files ({ 'sales.csv': 'region,amount\n…' }); what the program writes comes back in the result.
   What it does not know throws Unknown, and then the chat answers without a result.
   Values: int = BigInt, float = number, str = string, bool = boolean, None = null, list = Array,
   the rest are the classes below. */
(() => {
  class Unknown extends Error {}
  // an exception of the program itself; obj is the instance of the Python class
  // attributes of the real Python that this one does not know
  const REAL = {
    int: 'as_integer_ratio conjugate from_bytes to_bytes',
    float: 'as_integer_ratio conjugate fromhex hex',
    bool: 'as_integer_ratio conjugate from_bytes to_bytes',
    range: 'count index',
    defaultdict: 'default_factory',
    datetime: 'astimezone ctime dst fold fromisocalendar fromtimestamp isocalendar max min resolution time timestamp timetuple timetz tzinfo tzname utcfromtimestamp utcnow utcoffset utctimetuple',
    date: 'ctime fromisocalendar fromtimestamp isocalendar max min resolution timetuple',
    timedelta: 'max min resolution',
    're.Match': 'endpos expand lastgroup lastindex pos re regs string',
    're.Pattern': 'flags groupindex groups scanner subn',
    Path: 'absolute anchor as_uri chmod cwd drive expanduser from_uri full_match glob group hardlink_to home is_absolute is_block_device is_char_device is_dir is_fifo is_junction is_mount is_relative_to is_reserved is_socket is_symlink iterdir lchmod lstat match owner parents parser read_bytes readlink relative_to rename replace resolve rglob rmdir root samefile stat suffixes symlink_to touch unlink walk with_segments write_bytes',
    StringIO: 'detach encoding errors fileno isatty line_buffering newlines seekable truncate',
    TextIOWrapper: 'buffer detach encoding errors fileno isatty line_buffering newlines reconfigure seekable truncate write_through',
    _Reader: 'dialect',
    _Writer: 'dialect',
  };
  // files, and the modules csv, pathlib and io. _read, _write and _has come from the engine (see "disk")
  const FILES = `class UnsupportedOperation(OSError, ValueError):
    pass

class TextIOWrapper:
    def __init__(self, name, mode="r", keep=False):
        self.name = str(name)
        self.mode = mode
        self.closed = False
        self._at = 0
        kind = mode.replace("t", "").replace("+", "")
        if len(kind) != 1 and all(c in "rwax" for c in kind):
            raise ValueError("must have exactly one of create/read/write/append mode")
        self._reads = kind == "r" or "+" in mode
        self._writes = kind != "r" or "+" in mode
        if kind == "r":
            text = _read(self.name)
            self._text = text if keep else text.replace("\\r\\n", "\\n")
        elif kind == "a":
            self._text = _read(self.name) if _made(self.name) else ""
        elif kind == "x" and _made(self.name):
            raise FileExistsError(f"[Errno 17] File exists: {self.name!r}")
        elif kind in ("w", "x"):
            self._text = ""
        else:
            raise ValueError(f"invalid mode: {mode!r}")
        self._over = kind != "a" and "+" in mode
        if kind != "r":
            _write(self.name, self._text)
        if kind == "a":
            self._at = len(self._text)

    def _open(self):
        if self.closed:
            raise ValueError("I/O operation on closed file.")

    def _want(self, allowed, name):
        self._open()
        if not allowed:
            raise UnsupportedOperation("not " + name)

    def readable(self):
        return self._reads

    def writable(self):
        return self._writes

    def read(self, n=-1):
        self._want(self._reads, "readable")
        rest = self._text[self._at:] if n is None or n < 0 else self._text[self._at:self._at + n]
        self._at += len(rest)
        return rest

    def readline(self):
        self._want(self._reads, "readable")
        i = self._text.find("\\n", self._at)
        end = len(self._text) if i < 0 else i + 1
        line = self._text[self._at:end]
        self._at = end
        return line

    def readlines(self):
        return list(self)

    def __iter__(self):
        return self

    def __next__(self):
        line = self.readline()
        if not line:
            raise StopIteration
        return line

    def write(self, text):
        self._want(self._writes, "writable")
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        if self._over:
            self._text = self._text[:self._at] + text + self._text[self._at + len(text):]
            self._at += len(text)
        else:
            self._text += text
            self._at = len(self._text)
        self._save()
        return len(text)

    def _save(self):
        _write(self.name, self._text)

    def writelines(self, lines):
        for line in lines:
            self.write(line)

    def seek(self, n, whence=0):
        self._open()
        self._at = len(self._text) if whence == 2 else n
        return self._at

    def tell(self):
        self._open()
        return self._at

    def flush(self):
        return None

    def close(self):
        self.closed = True

    def __enter__(self):
        return self

    def __exit__(self, *more):
        self.closed = True
        return False

    def __repr__(self):
        return f"<_io.TextIOWrapper name={self.name!r} mode={self.mode!r} encoding='UTF-8'>"

class StringIO(TextIOWrapper):
    def __init__(self, text=""):
        self.name = ""
        self.mode = "w+"
        self._reads = self._writes = self._over = True
        self.closed = False
        self._at = 0
        self._text = text

    def _save(self):
        return None

    def getvalue(self):
        return self._text

def _cells(line, sep):
    if '"' not in line:
        return line.split(sep)
    out, cell, i, quoted = [], "", 0, False
    while i < len(line):
        c = line[i]
        if quoted and c == '"' and line[i + 1:i + 2] == '"':
            cell += c
            i += 1
        elif c == '"' and (quoted or cell == ""):
            quoted = not quoted
        elif c == sep and not quoted:
            out.append(cell)
            cell = ""
        else:
            cell += c
        i += 1
    out.append(cell)
    return out

def _cell(v, sep):
    s = "" if v is None else str(v)
    if sep in s or '"' in s or "\\n" in s or "\\r" in s:
        return '"' + s.replace('"', '""') + '"'
    return s

class _Reader:
    def __init__(self, source, sep):
        self._source = iter(source)
        self._sep = sep
        self.line_num = 0

    def __iter__(self):
        return self

    def __next__(self):
        line = next(self._source).rstrip("\\r\\n")
        self.line_num += 1
        return _cells(line, self._sep) if line else []

def reader(source, delimiter=",", **more):
    return _Reader(source, delimiter)

class DictReader:
    def __init__(self, source, fieldnames=None, delimiter=",", **more):
        self.reader = _Reader(source, delimiter)
        self._names = fieldnames

    @property
    def fieldnames(self):
        if self._names is None:
            try:
                self._names = next(self.reader)
            except StopIteration:
                return None
        return self._names

    def __iter__(self):
        return self

    def __next__(self):
        names = self.fieldnames
        row = next(self.reader)
        while row == []:
            row = next(self.reader)
        d = dict(zip(names, row))
        for n in names[len(row):]:
            d[n] = None
        if len(row) > len(names):
            d[None] = row[len(names):]
        return d

class _Writer:
    def __init__(self, target, sep, end):
        self._target = target
        self._sep = sep
        self._end = end

    def writerow(self, row):
        return self._target.write(self._sep.join([_cell(v, self._sep) for v in row]) + self._end)

    def writerows(self, rows):
        for row in rows:
            self.writerow(row)

def writer(target, delimiter=",", lineterminator="\\r\\n", **more):
    return _Writer(target, delimiter, lineterminator)

class DictWriter:
    def __init__(self, target, fieldnames, extrasaction="raise", delimiter=",", lineterminator="\\r\\n", **more):
        self.writer = _Writer(target, delimiter, lineterminator)
        self.fieldnames = list(fieldnames)
        self.extrasaction = extrasaction

    def writeheader(self):
        return self.writer.writerow(self.fieldnames)

    def writerow(self, row):
        extra = [k for k in row if k not in self.fieldnames]
        if extra and self.extrasaction == "raise":
            raise ValueError("dict contains fields not in fieldnames: " + ", ".join([repr(k) for k in extra]))
        return self.writer.writerow([row.get(k, "") for k in self.fieldnames])

    def writerows(self, rows):
        for row in rows:
            self.writerow(row)

class Path:
    def __init__(self, *parts):
        text = "/".join([str(p) for p in parts if str(p)])
        while text.startswith("./"):
            text = text[2:]
        self._p = text or "."

    @property
    def name(self):
        return self._p.split("/")[-1]

    @property
    def suffix(self):
        n = self.name
        return n[n.rfind("."):] if n.rfind(".") > 0 else ""

    @property
    def stem(self):
        n = self.name
        return n[:n.rfind(".")] if n.rfind(".") > 0 else n

    @property
    def parent(self):
        return Path("/".join(self._p.split("/")[:-1]))

    def with_suffix(self, suffix):
        return Path(self._p[:len(self._p) - len(self.suffix)] + suffix)

    def __truediv__(self, other):
        return Path(self._p, other)

    def __str__(self):
        return self._p

    def __repr__(self):
        return f"PosixPath({self._p!r})"

    def __eq__(self, other):
        return isinstance(other, Path) and self._p == other._p

    def exists(self):
        return _has(self._p)

    def is_file(self):
        return _has(self._p)

    def read_text(self, encoding=None, errors=None):
        return TextIOWrapper(self._p).read()

    def write_text(self, text, encoding=None, **more):
        if not isinstance(text, str):
            raise TypeError(f"data must be str, not {type(text).__name__}")
        return TextIOWrapper(self._p, "w").write(text)

    def open(self, mode="r", **more):
        return TextIOWrapper(self._p, mode)

    @property
    def parts(self):
        return tuple(x for x in self._p.split("/") if x)

    def joinpath(self, *more):
        return Path(self._p, *more)

    def with_name(self, name):
        return self.parent / name

    def with_stem(self, stem):
        return self.parent / (stem + self.suffix)

    def as_posix(self):
        return self._p

    def __lt__(self, other):
        return self._p < other._p

    def __hash__(self):
        return self._p

    def mkdir(self, **more):
        return None
`;
  // the module datetime, as far as short programs need it: the small Python runs it like any other program
  const DATES = `_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

def _dim(y, m):
    return 29 if m == 2 and y % 4 == 0 and (y % 100 != 0 or y % 400 == 0) else _DAYS[m - 1]

def _number(y, m, d):
    p = y - 1
    return p * 365 + p // 4 - p // 100 + p // 400 + sum(_dim(y, i) for i in range(1, m)) + d

def _parts(n):
    y = n * 400 // 146097 + 1
    while _number(y, 1, 1) > n:
        y -= 1
    while _number(y + 1, 1, 1) <= n:
        y += 1
    d = n - _number(y, 1, 1) + 1
    m = 1
    while d > _dim(y, m):
        d -= _dim(y, m)
        m += 1
    return y, m, d

def _check(y, m, d, h=0, mi=0, s=0):
    if not 1 <= m <= 12:
        raise ValueError("month must be in 1..12")
    if not 1 <= d <= _dim(y, m):
        raise ValueError("day is out of range for month")
    if not 0 <= h <= 23:
        raise ValueError("hour must be in 0..23")
    if not 0 <= mi <= 59:
        raise ValueError("minute must be in 0..59")
    if not 0 <= s <= 59:
        raise ValueError("second must be in 0..59")

def _show(x, form):
    h, mi, s, us = (x.hour, x.minute, x.second, x.microsecond) if isinstance(x, datetime) else (0, 0, 0, 0)
    w = x.weekday()
    jan = _number(x.year, 1, 1)
    parts = {"Y": f"{x.year:04d}", "y": f"{x.year % 100:02d}", "m": f"{x.month:02d}", "d": f"{x.day:02d}", "B": _MONTHS[x.month - 1], "b": _MONTHS[x.month - 1][:3], "A": _WEEK[w], "a": _WEEK[w][:3], "H": f"{h:02d}", "I": f"{(h - 1) % 12 + 1:02d}", "M": f"{mi:02d}", "S": f"{s:02d}", "f": f"{us:06d}", "p": "AM" if h < 12 else "PM", "j": f"{x.toordinal() - jan + 1:03d}", "w": str((w + 1) % 7), "%": "%", "F": x.isoformat()[:10], "T": f"{h:02d}:{mi:02d}:{s:02d}"}
    out = ""
    i = 0
    while i < len(form):
        if form[i] == "%" and i + 1 < len(form):
            if form[i + 1] == "-":
                out += parts[form[i + 2]].lstrip("0")
                i += 3
            else:
                if form[i + 1] not in parts:
                    _dont("strftime")
                out += parts[form[i + 1]]
                i += 2
        else:
            out += form[i]
            i += 1
    return out

class timedelta:
    def __init__(self, days=0, seconds=0, microseconds=0, milliseconds=0, minutes=0, hours=0, weeks=0):
        us = int(round((((weeks * 7 + days) * 24 + hours) * 60 + minutes) * 60000000 + seconds * 1000000 + milliseconds * 1000 + microseconds))
        self._us = us
        self.days = us // 86400000000
        self.seconds = us % 86400000000 // 1000000
        self.microseconds = us % 1000000
    def total_seconds(self):
        return self._us / 1000000
    def __str__(self):
        s = self.seconds
        t = f"{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}" + (f".{self.microseconds:06d}" if self.microseconds else "")
        return f"{self.days} day{'' if abs(self.days) == 1 else 's'}, {t}" if self.days else t
    def __repr__(self):
        l = [f"{n}={v}" for n, v in (("days", self.days), ("seconds", self.seconds), ("microseconds", self.microseconds)) if v]
        return f"datetime.timedelta({', '.join(l) or '0'})"
    def __add__(self, o):
        return timedelta(microseconds=self._us + o._us) if isinstance(o, timedelta) else o + self
    def __sub__(self, o):
        return timedelta(microseconds=self._us - o._us)
    def __neg__(self):
        return timedelta(microseconds=-self._us)
    def __mul__(self, n):
        return timedelta(microseconds=self._us * n)
    def __rmul__(self, n):
        return timedelta(microseconds=self._us * n)
    def __truediv__(self, o):
        return self._us / o._us if isinstance(o, timedelta) else timedelta(microseconds=self._us / o)
    def __floordiv__(self, o):
        return self._us // o._us if isinstance(o, timedelta) else timedelta(microseconds=self._us // o)
    def __eq__(self, o):
        return isinstance(o, timedelta) and self._us == o._us
    def __lt__(self, o):
        return self._us < o._us
    def __le__(self, o):
        return self._us <= o._us
    def __gt__(self, o):
        return self._us > o._us
    def __ge__(self, o):
        return self._us >= o._us
    def __bool__(self):
        return self._us != 0

class date:
    def __init__(self, year, month, day):
        _check(year, month, day)
        self.year, self.month, self.day = year, month, day
    @classmethod
    def today(cls):
        return cls(*_now()[:3])
    @classmethod
    def fromordinal(cls, n):
        return cls(*_parts(n))
    @classmethod
    def fromisoformat(cls, s):
        l = s.split("-")
        if len(l) != 3 or not all(x.isdigit() for x in l):
            raise ValueError(f"Invalid isoformat string: {s!r}")
        return cls(*[int(x) for x in l])
    def toordinal(self):
        return _number(self.year, self.month, self.day)
    def weekday(self):
        return (self.toordinal() + 6) % 7
    def isoweekday(self):
        return self.weekday() + 1
    def isoformat(self):
        return f"{self.year:04d}-{self.month:02d}-{self.day:02d}"
    def strftime(self, form):
        return _show(self, form)
    def __format__(self, form):
        return _show(self, form) if form else str(self)
    def replace(self, year=None, month=None, day=None):
        return date(year or self.year, month or self.month, day or self.day)
    def __str__(self):
        return self.isoformat()
    def __repr__(self):
        return f"datetime.date({self.year}, {self.month}, {self.day})"
    def _all(self):
        return (self.year, self.month, self.day)
    def __add__(self, o):
        return date(*_parts(self.toordinal() + o.days))
    def __radd__(self, o):
        return self + o
    def __sub__(self, o):
        return date(*_parts(self.toordinal() - o.days)) if isinstance(o, timedelta) else timedelta(days=self.toordinal() - o.toordinal())
    def __eq__(self, o):
        return isinstance(o, date) and self._all() == o._all()
    def __lt__(self, o):
        return self._all() < o._all()
    def __le__(self, o):
        return self._all() <= o._all()
    def __gt__(self, o):
        return self._all() > o._all()
    def __ge__(self, o):
        return self._all() >= o._all()

class datetime(date):
    def __init__(self, year, month, day, hour=0, minute=0, second=0, microsecond=0):
        _check(year, month, day, hour, minute, second)
        self.year, self.month, self.day = year, month, day
        self.hour, self.minute, self.second, self.microsecond = hour, minute, second, microsecond
    @classmethod
    def now(cls, tz=None):
        return cls(*_now())
    @classmethod
    def today(cls):
        return cls(*_now())
    @classmethod
    def fromisoformat(cls, s):
        d = date.fromisoformat(s[:10])
        t = [int(x) for x in s[11:19].split(":")] if len(s) > 10 else []
        return cls(d.year, d.month, d.day, *t)
    @classmethod
    def strptime(cls, s, form):
        got = {"Y": 1900, "m": 1, "d": 1, "H": 0, "M": 0, "S": 0}
        sizes = {"Y": 4, "y": 2, "m": 2, "d": 2, "H": 2, "I": 2, "M": 2, "S": 2}
        i = j = 0
        wrong = ValueError(f"time data {s!r} does not match format {form!r}")
        while j < len(form):
            if form[j] != "%":
                if i >= len(s) or s[i] != form[j]:
                    raise wrong
                i += 1
                j += 1
                continue
            c = form[j + 1]
            j += 2
            if c in "BbAap":
                names = {"B": _MONTHS, "b": [x[:3] for x in _MONTHS], "A": _WEEK, "a": [x[:3] for x in _WEEK], "p": ["AM", "PM"]}[c]
                hit = [n for n, x in enumerate(names) if s[i:i + len(x)].lower() == x.lower()]
                if not hit:
                    raise wrong
                i += len(names[hit[0]])
                got["m" if c in "Bb" else c] = hit[0] + 1 if c in "Bb" else hit[0]
                continue
            n = i
            if c not in sizes:
                _dont("strptime")
            while n < len(s) and n - i < sizes[c] and s[n].isdigit():
                n += 1
            if n == i or (c == "Y" and n - i < 4):
                raise wrong
            got[c] = int(s[i:n])
            i = n
        if i < len(s):
            raise ValueError(f"unconverted data remains: {s[i:]}")
        if "y" in got:
            got["Y"] = got["y"] + (2000 if got["y"] < 69 else 1900)
        if "I" in got:
            got["H"] = got["I"] % 12 + 12 * got.get("p", 0)
        return cls(got["Y"], got["m"], got["d"], got["H"], got["M"], got["S"])
    @classmethod
    def combine(cls, d, t):
        return cls(d.year, d.month, d.day, t.hour, t.minute, t.second)
    def date(self):
        return date(self.year, self.month, self.day)
    def isoformat(self, sep="T"):
        return f"{self.year:04d}-{self.month:02d}-{self.day:02d}{sep}{self.hour:02d}:{self.minute:02d}:{self.second:02d}" + (f".{self.microsecond:06d}" if self.microsecond else "")
    def replace(self, year=None, month=None, day=None, hour=None, minute=None, second=None, microsecond=None):
        def pick(a, b):
            return b if a is None else a
        return datetime(pick(year, self.year), pick(month, self.month), pick(day, self.day), pick(hour, self.hour), pick(minute, self.minute), pick(second, self.second), pick(microsecond, self.microsecond))
    def __str__(self):
        return self.isoformat(" ")
    def __repr__(self):
        l = [self.year, self.month, self.day, self.hour, self.minute] + ([self.second] if self.second or self.microsecond else []) + ([self.microsecond] if self.microsecond else [])
        return f"datetime.datetime({', '.join(str(x) for x in l)})"
    def _all(self):
        return (self.year, self.month, self.day, self.hour, self.minute, self.second, self.microsecond)
    def _us(self):
        return ((self.toordinal() * 24 + self.hour) * 60 + self.minute) * 60000000 + self.second * 1000000 + self.microsecond
    def __add__(self, o):
        n = self._us() + o._us
        s = n % 86400000000
        return datetime(*_parts(n // 86400000000), s // 3600000000, s // 60000000 % 60, s // 1000000 % 60, s % 1000000)
    def __sub__(self, o):
        return self + -o if isinstance(o, timedelta) else timedelta(microseconds=self._us() - o._us())
`;

  class Raised extends Error { constructor(obj, line) { super('raised'); this.obj = obj; this.line = line; } }
  class Jump { constructor(kind, value) { this.kind = kind; this.value = value; } }
  class Tuple { constructor(items) { this.items = items; } }
  class Dict { constructor() { this.m = new Map(); this.make = null; this.kind = 'dict'; } get size() { return this.m.size; } }
  class PySet { constructor(frozen) { this.m = new Map(); this.frozen = !!frozen; } }
  class Range { constructor(a, b, s) { this.a = a; this.b = b; this.s = s; } get size() { const n = this.s > 0n ? (this.b - this.a + this.s - 1n) / this.s : (this.a - this.b - this.s - 1n) / -this.s; return n > 0n ? Number(n) : 0; } }
  class Iter { constructor(it, name) { this.it = it; this.name = name; } }
  class Fn { constructor(o) { Object.assign(this, o); this.attrs = new Map(); } }
  class Builtin { constructor(name, run, type) { this.name = name; this.run = run; this.type = type; } }
  class Bound { constructor(self, fn) { this.self = self; this.fn = fn; } }
  class Cls { constructor(name, bases) { this.name = name; this.bases = bases; this.d = new Map(); } }
  class Obj { constructor(cls) { this.cls = cls; this.a = new Map(); } }
  class Mod { constructor(name, d) { this.name = name; this.d = d; } }
  class Deque { constructor(items, max) { this.items = items; this.max = max; } }

  /* ---------- text to tokens ---------- */
  const OPS = ['**=', '//=', '>>=', '<<=', '...', '!=', '==', '<=', '>=', '->', ':=', '**', '//', '<<', '>>', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '@=', '+', '-', '*', '/', '%', '@', '&', '|', '^', '~', '<', '>', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '='];
  const ESC = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0', a: '\x07', b: '\b', f: '\f', v: '\v', '\n': '' };
  const unescape = s => s.replace(/\\(x[\da-fA-F]{2}|u[\da-fA-F]{4}|U[\da-fA-F]{8}|[\s\S])/g, (x, c) => (/^[xuU]./.test(c) && c.length > 1 ? String.fromCodePoint(parseInt(c.slice(1), 16)) : c in ESC ? ESC[c] : x));

  const tokens = src => {
    const out = [], indents = [0]; let i = 0, line = 1, depth = 0, start = true; const s = `${src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ')}\n`;
    const add = (t, v, more) => out.push({ t, v, line, ...more });
    while (i < s.length) {
      if (start && !depth) {
        const m = /^ */.exec(s.slice(i, i + 400))[0].length; const c = s[i + m];
        if (c === '\n') { i += m + 1; line++; continue; }
        if (c === '#') { while (s[i] !== '\n') i++; continue; }
        if (c === undefined) break;
        if (m > indents[indents.length - 1]) { indents.push(m); add('indent'); }
        while (m < indents[indents.length - 1]) { indents.pop(); add('dedent'); }
        if (m !== indents[indents.length - 1]) throw new Unknown('indentation');
        i += m; start = false; continue;
      }
      const c = s[i];
      if (c === '\n') { if (!depth) { add('nl'); start = true; } i++; line++; continue; }
      if (c === ' ') { i++; continue; }
      if (c === '#') { while (s[i] !== '\n') i++; continue; }
      if (c === '\\' && s[i + 1] === '\n') { i += 2; line++; continue; }
      const q = /^([rRbBuUfF]{0,2})("""|'''|"|')/.exec(s.slice(i, i + 5));
      if (q) {
        const pre = q[1].toLowerCase(), end = q[2]; let j = i + q[0].length, body = '';
        for (;;) {
          if (j >= s.length || (end.length === 1 && s[j] === '\n')) throw new Unknown('string');
          if (s[j] === '\\') { body += s.slice(j, j + 2); j += 2; continue; }
          if (s.startsWith(end, j)) break;
          body += s[j++];
        }
        if (pre.includes('b')) throw new Unknown('bytes');
        add('str', pre.includes('f') || pre.includes('r') ? body : unescape(body), { f: pre.includes('f'), r: pre.includes('r') });
        line += (s.slice(i, j).match(/\n/g) || []).length; i = j + end.length; continue;
      }
      const n = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*)?\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*\.?(?:[eE][+-]?\d+)?)/.exec(s.slice(i, i + 60));
      if (n && /\d/.test(c + (s[i + 1] || ''))) { const v = n[0].replace(/_/g, ''); if (/[jJ]/.test(s[i + n[0].length] || '')) throw new Unknown('complex'); add('num', /^0[xXbB]/.test(v) || /^\d+$/.test(v) ? BigInt(v) : parseFloat(v)); i += n[0].length; continue; }
      const w = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(s.slice(i, i + 80)); if (w) { add('name', w[0]); i += w[0].length; continue; }
      const op = OPS.find(o => s.startsWith(o, i)); if (!op) throw new Unknown(`sign ${c}`);
      if ('([{'.includes(op)) depth++; if (')]}'.includes(op)) depth--; add('op', op); i += op.length;
    }
    if (!start) add('nl'); while (indents.length > 1) { indents.pop(); add('dedent'); } add('end'); return out;
  };

  /* ---------- tokens to a tree ---------- */
  const KEY = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
  const parse = (src, line0 = 0) => {
    const T = tokens(src); let i = 0; const cur = () => T[i]; const is = v => (T[i].t === 'op' || T[i].t === 'name') && T[i].v === v; const eat = v => (is(v) ? T[i++] : null);
    const need = v => { if (!is(v)) throw new Unknown(`"${v}" expected in line ${T[i].line + line0}`); return T[i++]; }; const name = () => { if (T[i].t !== 'name' || KEY.has(T[i].v)) throw new Unknown('name expected'); return T[i++].v; };
    const node = (k, o) => ({ k, line: cur().line + line0, ...o });
    const bin = (next, ops) => () => { let a = next(); while (cur().t === 'op' && ops.includes(cur().v)) { const n = node('bin', { op: T[i++].v }); n.a = a; n.b = next(); a = n; } return a; };

    const fstring = (s, raw) => {
      const parts = []; let j = 0, text = ''; const push = () => { if (text) parts.push(raw ? text : unescape(text)); text = ''; };
      while (j < s.length) {
        if (s.startsWith('{{', j) || s.startsWith('}}', j)) { text += s[j]; j += 2; continue; }
        if (s[j] !== '{') { text += s[j++]; continue; }
        push(); let d = 0, e = j + 1, q = ''; for (; e < s.length; e++) { const c = s[e]; if (q) { if (c === q) q = ''; continue; } if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) d++; else if (d && ')]}'.includes(c)) d--; else if (!d && (c === '}' || c === ':' || (c === '!' && s[e + 1] !== '='))) break; }
        let ex = s.slice(j + 1, e), conv = '', spec = null; const show = /=\s*$/.test(ex) && !/[=!<>]=\s*$/.test(ex) ? ex : ''; if (show) ex = ex.replace(/=\s*$/, '');
        if (s[e] === '!') { conv = s[e + 1]; e += 2; } if (s[e] === ':') { let z = e + 1, dd = 0; while (z < s.length && (dd || s[z] !== '}')) { if (s[z] === '{') dd++; if (s[z] === '}') dd--; z++; } spec = fstring(s.slice(e + 1, z), raw); e = z; }
        if (s[e] !== '}') throw new Unknown('f-string'); if (show) parts.push(show); parts.push({ e: parse(`(${ex.trim()})`, cur().line + line0 - 1).expr(), conv: conv || (show && !spec ? 'r' : ''), spec }); j = e + 1;
      }
      push(); return parts;
    };

    const comp = (kind, a, b) => { const g = []; while (is('for') || is('async')) { if (eat('async')) throw new Unknown('async'); need('for'); const to = targets(); need('in'); const from = orTest(); const ifs = []; while (eat('if')) ifs.push(orTest()); g.push({ to, from, ifs }); } return node('comp', { kind, a, b, g }); };
    const atom = () => {
      const t = cur();
      if (t.t === 'num') { i++; return node('val', { v: t.v }); }
      if (t.t === 'str') { const parts = []; while (cur().t === 'str') { const x = T[i++]; if (x.f) parts.push(...fstring(x.v, x.r)); else parts.push(x.v); } return parts.every(x => typeof x === 'string') ? node('val', { v: parts.join('') }) : node('fstr', { parts }); }
      if (t.t === 'name') {
        if (t.v in { True: 1, False: 1, None: 1 }) { i++; return node('val', { v: { True: true, False: false, None: null }[t.v] }); }
        if (t.v === 'await') { i++; return atomic(); }
        if (KEY.has(t.v)) throw new Unknown(`"${t.v}" in line ${t.line + line0}`); i++; return node('name', { id: t.v });
      }
      if (eat('...')) return node('val', { v: null });
      if (eat('(')) { if (eat(')')) return node('tuple', { l: [] }); if (is('yield')) { const y = yieldEx(); need(')'); return y; } const a = star(); if (is('for')) { const c = comp('gen', a); need(')'); return c; } if (!is(',')) { need(')'); return { ...a, par: true }; } const l = [a]; while (eat(',')) { if (is(')')) break; l.push(star()); } need(')'); return node('tuple', { l }); }
      if (eat('[')) { if (eat(']')) return node('list', { l: [] }); const a = star(); if (is('for')) { const c = comp('list', a); need(']'); return c; } const l = [a]; while (eat(',')) { if (is(']')) break; l.push(star()); } need(']'); return node('list', { l }); }
      if (eat('{')) {
        if (eat('}')) return node('dict', { l: [] }); const l = []; let dict = null;
        do { if (is('}')) break; if (eat('**')) { l.push([null, orTest()]); dict = true; continue; } const a = star(); if (eat(':')) { const b = test(); if (is('for')) { const c = comp('dict', a, b); need('}'); return c; } l.push([a, b]); dict = true; } else { if (is('for')) { const c = comp('set', a); need('}'); return c; } l.push(a); dict = false; } } while (eat(','));
        need('}'); return node(dict ? 'dict' : 'set', { l });
      }
      throw new Unknown(`line ${t.line + line0}`);
    };
    const slice = () => { const n = node('slice', {}); if (!is(':')) { const a = test(); if (!is(':')) return a; n.a = a; } need(':'); if (!is(']') && !is(':') && !is(',')) n.b = test(); if (eat(':') && !is(']') && !is(',')) n.s = test(); return n; };
    const atomic = () => {
      let a = atom();
      for (;;) {
        if (eat('.')) { const n = node('attr', { a }); n.id = T[i++].v; a = n; continue; }
        if (is('[')) { const n = node('index', { a }); i++; const l = [slice()]; let many = false; while (eat(',')) { many = true; if (is(']')) break; l.push(slice()); } need(']'); n.b = many ? node('tuple', { l }) : l[0]; a = n; continue; }
        if (is('(')) {
          const n = node('call', { f: a, args: [], kw: [] }); i++;
          while (!is(')')) { if (eat('**')) n.kw.push([null, test()]); else if (eat('*')) n.args.push({ k: 'star', a: test() }); else if (cur().t === 'name' && T[i + 1].v === '=' && T[i + 1].t === 'op') { const id = T[i].v; i += 2; n.kw.push([id, test()]); } else { const x = named(); if (is('for')) n.args.push(comp('gen', x)); else n.args.push(x); } if (!eat(',')) break; }
          need(')'); a = n; continue;
        }
        return a;
      }
    };
    const power = () => { const a = atomic(); if (is('**')) { const n = node('bin', { op: '**' }); i++; n.a = a; n.b = unary(); return n; } return a; };
    const unary = () => { if (cur().t === 'op' && ['-', '+', '~'].includes(cur().v)) { const n = node('un', { op: T[i++].v }); n.a = unary(); return n; } return power(); };
    const term = bin(unary, ['*', '/', '//', '%', '@']), arith = bin(term, ['+', '-']), shifted = bin(arith, ['<<', '>>']), band = bin(shifted, ['&']), bxor = bin(band, ['^']), bor = bin(bxor, ['|']);
    const compare = () => { const a = bor(); const ops = []; const n = node('cmp', { a, ops }); for (;;) { let op = ''; if (cur().t === 'op' && ['<', '>', '==', '>=', '<=', '!='].includes(cur().v)) op = T[i++].v; else if (eat('in')) op = 'in'; else if (is('not') && T[i + 1].v === 'in') { i += 2; op = 'not in'; } else if (eat('is')) op = eat('not') ? 'is not' : 'is'; else break; ops.push([op, bor()]); } return ops.length ? n : a; };
    const notTest = () => { if (is('not')) { const n = node('not', {}); i++; n.a = notTest(); return n; } return compare(); };
    const andTest = () => { let a = notTest(); while (eat('and')) a = node('and', { a, b: notTest() }); return a; }; const orTest = () => { let a = andTest(); while (eat('or')) a = node('or', { a, b: andTest() }); return a; };
    const params = end => {
      const l = []; let only = false; while (!is(end)) { if (eat('/')) { eat(','); continue; } if (eat('**')) l.push({ n: name(), kind: '**' }); else if (eat('*')) { if (is(',')) only = true; else { l.push({ n: name(), kind: '*' }); only = true; } } else l.push({ n: name(), kind: only ? 'key' : '' }); const x = l[l.length - 1]; if (end !== ':' && eat(':')) { const at = i; x.type = test(); x.typeAt = [at, i]; } if (eat('=')) x.def = test(); if (!eat(',')) break; } return l;
    };
    const test = () => { if (is('lambda')) { const n = node('lambda', {}); i++; n.params = params(':'); need(':'); n.body = test(); return n; } const a = orTest(); if (is('if')) { const n = node('cond', { a }); i++; n.c = orTest(); need('else'); n.b = test(); return n; } return a; };
    const named = () => { const a = test(); if (a.k === 'name' && is(':=')) { const n = node('walrus', { id: a.id }); i++; n.a = test(); return n; } return a; };
    const star = () => { if (eat('*')) return { k: 'star', a: bor() }; return named(); };
    const yieldEx = () => { const n = node('yield', {}); need('yield'); n.from = !!eat('from'); n.a = is(')') || cur().t === 'nl' ? null : exprs(); return n; };
    const exprs = () => { const a = star(); if (!is(',')) { if (a.k === 'star') throw new Unknown('star'); return a; } const l = [a]; while (eat(',')) { if (cur().t === 'nl' || is(')') || is('=') || is(':') || is(']')) break; l.push(star()); } return node('tuple', { l }); };
    const target1 = () => { if (eat('*')) return { k: 'star', a: atomic() }; return atomic(); };
    const targets = () => { const a = target1(); if (!is(',')) return a; const l = [a]; while (eat(',')) { if (is('in') || is('=')) break; l.push(target1()); } return node('tuple', { l }); };

    const block = () => { need(':'); if (cur().t !== 'nl') return simple(); i++; if (cur().t !== 'indent') throw new Unknown(`indented block expected in line ${cur().line + line0}`); i++; const l = []; while (cur().t !== 'dedent' && cur().t !== 'end') l.push(...statement()); if (cur().t === 'dedent') i++; return l; };
    const simple = () => { const l = []; do { if (cur().t === 'nl') break; l.push(small()); } while (eat(';')); if (cur().t !== 'nl' && cur().t !== 'end') throw new Unknown(`line ${cur().line + line0}`); if (cur().t === 'nl') i++; return l; };
    const dotted = () => { let n = name(); while (eat('.')) n += `.${name()}`; return n; };
    const small = () => {
      const n = node('', {}); const kw = cur().t === 'name' ? cur().v : '';
      if (kw === 'pass' || kw === 'break' || kw === 'continue') { i++; return { ...n, k: kw }; }
      if (kw === 'return') { i++; return { ...n, k: 'return', a: cur().t === 'nl' || is(';') ? null : exprs() }; }
      if (kw === 'raise') { i++; const a = cur().t === 'nl' ? null : test(); const from = eat('from') ? test() : null; return { ...n, k: 'raise', a, from }; }
      if (kw === 'global' || kw === 'nonlocal') { i++; const l = [name()]; while (eat(',')) l.push(name()); return { ...n, k: kw, l }; }
      if (kw === 'del') { i++; const t = targets(); return { ...n, k: 'del', l: t.k === 'tuple' ? t.l : [t] }; }
      if (kw === 'assert') { i++; const a = test(); return { ...n, k: 'assert', a, b: eat(',') ? test() : null }; }
      if (kw === 'import') { i++; const l = []; do { const m = dotted(); l.push([m, eat('as') ? name() : '']); } while (eat(',')); return { ...n, k: 'import', l }; }
      if (kw === 'from') { i++; let m = ''; while (is('.') || is('...')) { m += '.'; i++; } if (!is('import')) m += dotted(); need('import'); const par = eat('('); const l = []; if (eat('*')) l.push(['*', '']); else do { if (is(')')) break; const x = name(); l.push([x, eat('as') ? name() : '']); } while (eat(',')); if (par) need(')'); return { ...n, k: 'from', m, l }; }
      if (kw === 'yield') return { ...n, k: 'expr', a: yieldEx() };
      const a = exprs(); if (is(':') && ['name', 'attr', 'index'].includes(a.k)) { i++; const at = i; const type = test(); const b = eat('=') ? exprs() : null; return { ...n, k: 'ann', to: a, type, a: b, at }; }
      if (cur().t === 'op' && /^(?:\*\*|\/\/|>>|<<|[-+*/%&|^@])=$/.test(cur().v)) { const op = T[i++].v.slice(0, -1); return { ...n, k: 'aug', to: a, op, a: exprs() }; }
      if (is('=')) { const l = [a]; while (eat('=')) l.push(is('yield') ? yieldEx() : exprs()); return { ...n, k: 'set', to: l.slice(0, -1), a: l[l.length - 1] }; } return { ...n, k: 'expr', a };
    };
    const statement = () => {
      const n = node('', {}); if (eat('async')) { if (!is('def')) throw new Unknown('async'); return [{ ...n, ...def([]), async: true }]; }
      if (is('@')) { const deco = []; while (eat('@')) { deco.push(named()); if (cur().t !== 'nl') throw new Unknown('decorator'); i++; } const a = !!eat('async'); if (is('class')) return [{ ...n, ...cls(deco) }]; return [{ ...n, ...def(deco), async: a }]; }
      if (is('def')) return [{ ...n, ...def([]) }]; if (is('class')) return [{ ...n, ...cls([]) }];
      if (eat('if')) { const l = [[named(), block()]]; while (eat('elif')) l.push([named(), block()]); return [{ ...n, k: 'if', l, other: eat('else') ? block() : null }]; }
      if (eat('while')) { const c = named(); const body = block(); return [{ ...n, k: 'while', c, body, other: eat('else') ? block() : null }]; }
      if (eat('for')) { const to = targets(); need('in'); const from = exprs(); const body = block(); return [{ ...n, k: 'for', to, from, body, other: eat('else') ? block() : null }]; }
      if (eat('try')) { const body = block(); const l = []; while (eat('except')) { const ex = { type: null, as: '' }; if (!is(':')) { ex.type = exprs(); if (eat('as')) ex.as = name(); } ex.body = block(); l.push(ex); } const other = eat('else') ? block() : null; return [{ ...n, k: 'try', body, l, other, last: eat('finally') ? block() : null }]; }
      if (eat('with')) { const l = []; do { const a = test(); l.push([a, eat('as') ? target1() : null]); } while (eat(',')); return [{ ...n, k: 'with', l, body: block() }]; }
      return simple();
    };
    const def = deco => { need('def'); const id = name(); need('('); const l = params(')'); need(')'); if (eat('->')) test(); const body = block(); return { k: 'def', id, params: l, body, deco }; };
    const cls = deco => { need('class'); const id = name(); const bases = [], kw = []; if (eat('(')) { while (!is(')')) { if (cur().t === 'name' && T[i + 1].v === '=') { const x = name(); i++; kw.push([x, test()]); } else bases.push(test()); if (!eat(',')) break; } need(')'); } return { k: 'class', id, bases, kw, body: block(), deco }; };
    return { all: () => { const l = []; while (cur().t !== 'end') { if (cur().t === 'nl') { i++; continue; } if (cur().t === 'indent') throw new Unknown('indentation'); l.push(...statement()); } return l; }, expr: () => { const a = exprs(); while (cur().t === 'nl') i++; if (cur().t !== 'end') throw new Unknown('expression'); return a; } };
  };

  // names that a function assigns: they are its own variables
  const assigned = body => {
    const s = new Set(), out = new Set(); let gen = false; const to = t => { if (!t) return; if (t.k === 'name') s.add(t.id); else if (t.k === 'tuple' || t.k === 'list') t.l.forEach(to); else if (t.k === 'star') to(t.a); };
    const ex = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(ex); return; } if (e.k === 'lambda') return; if (e.k === 'yield') gen = true; if (e.k === 'walrus') s.add(e.id); Object.keys(e).forEach(k => { if (k !== 'type') ex(e[k]); }); };
    const st = l => (l || []).forEach(x => {
      if (x.k === 'def' || x.k === 'class') { s.add(x.id); return; } if (x.k === 'global' || x.k === 'nonlocal') { x.l.forEach(n => out.add(n)); return; }
      if (x.k === 'set') x.to.forEach(to); if (x.k === 'aug' || x.k === 'ann' || x.k === 'for') to(x.to); if (x.k === 'import') x.l.forEach(([m, as]) => s.add(as || m.split('.')[0])); if (x.k === 'from') x.l.forEach(([m, as]) => s.add(as || m)); if (x.k === 'with') x.l.forEach(y => to(y[1])); if (x.k === 'try') { st(x.body); x.l.forEach(y => { if (y.as) s.add(y.as); st(y.body); }); st(x.other); st(x.last); return; }
      if (x.k === 'if') { x.l.forEach(([c, b]) => { ex(c); st(b); }); st(x.other); return; } if (x.k === 'for' || x.k === 'while') { ex(x.from || x.c); st(x.body); st(x.other); return; } if (x.k === 'with') { x.l.forEach(y => ex(y[0])); st(x.body); return; } ex(x.a); ex(x.to);
    });
    st(body); out.forEach(n => s.delete(n)); return { own: s, out, gen };
  };

  /* ---------- running ---------- */
  const run = (code, opt = {}) => {
    const out = []; let steps = 0, size = 0, line = 0, depth = 0; const MAX = opt.steps || 250000; const notes = new Set(); const inputs = [...(opt.inputs || [])]; const disk = new Map(Object.entries(opt.files || {})), written = new Set();
    const tick = l => { if (l) line = l; if (++steps > MAX) { const e = new Unknown('long'); e.long = true; throw e; } };
    const print = t => { size += t.length; if (size > 60000) { const e = new Unknown('long'); e.long = true; throw e; } out.push(t); };

    /* classes of errors */
    const object = new Cls('object', []); const E = {}; const mk = (n, b) => { E[n] = new Cls(n, [b ? E[b] : object]); E[n].err = true; };
    mk('BaseException'); mk('Exception', 'BaseException'); [['ArithmeticError', 'Exception'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['LookupError', 'Exception'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['ValueError', 'Exception'], ['TypeError', 'Exception'], ['NameError', 'Exception'], ['UnboundLocalError', 'NameError'], ['AttributeError', 'Exception'], ['RuntimeError', 'Exception'], ['RecursionError', 'RuntimeError'], ['NotImplementedError', 'RuntimeError'], ['StopIteration', 'Exception'], ['AssertionError', 'Exception'], ['OSError', 'Exception'], ['FileNotFoundError', 'OSError'], ['PermissionError', 'OSError'], ['ConnectionError', 'OSError'], ['TimeoutError', 'OSError'], ['ImportError', 'Exception'], ['ModuleNotFoundError', 'ImportError'], ['KeyboardInterrupt', 'BaseException'], ['SystemExit', 'BaseException'], ['EOFError', 'Exception'], ['UnicodeError', 'ValueError'], ['Warning', 'Exception']].forEach(([n, b]) => mk(n, b));
    const error = (cls, ...args) => { const o = new Obj(typeof cls === 'string' ? E[cls] : cls); o.a.set('args', new Tuple(args)); return o; }; const fail = (cls, ...args) => { throw new Raised(error(cls, ...args), line); };

    /* kinds of values */
    const int = v => typeof v === 'bigint' || typeof v === 'boolean'; const num = v => int(v) || typeof v === 'number'; const big = v => (typeof v === 'bigint' ? v : v ? 1n : 0n);
    const TYPE = v => (v === null ? 'NoneType' : v === undefined ? 'NoneType' : typeof v === 'bigint' ? 'int' : typeof v === 'number' ? 'float' : typeof v === 'boolean' ? 'bool' : typeof v === 'string' ? 'str' : Array.isArray(v) ? 'list' : v instanceof Tuple ? (v.type ? v.type.name : 'tuple') : v instanceof Dict ? v.kind : v instanceof PySet ? (v.frozen ? 'frozenset' : 'set') : v instanceof Range ? 'range' : v instanceof Obj ? v.cls.shown || v.cls.name : v instanceof Cls ? 'type' : v instanceof Fn ? 'function' : v instanceof Bound ? 'method' : v instanceof Builtin ? (v.type ? 'type' : 'builtin_function_or_method') : v instanceof Iter ? v.name : v instanceof Deque ? 'deque' : v instanceof Mod ? 'module' : 'object');
    const mro = c => { const l = [], go = x => { if (l.includes(x)) l.splice(l.indexOf(x), 1); l.push(x); x.bases.forEach(go); }; go(c); return l; }; const find = (c, n) => { for (const x of mro(c)) if (x.d.has(n)) return x.d.get(n); return undefined; }; const isSub = (c, b) => mro(c).includes(b);
    const ids = new Map(); const idOf = o => { if (!ids.has(o)) ids.set(o, ids.size + 1); return ids.get(o); };
    const key = v => { if (typeof v === 'string') return `s${v}`; if (int(v)) return `n${big(v)}`; if (typeof v === 'number') return Number.isInteger(v) ? `n${BigInt(v)}` : `f${v}`; if (v === null) return 'N'; if (v instanceof Tuple) return `t(${v.items.map(key).join('\u0001')})`; if (Array.isArray(v) || v instanceof Dict || v instanceof Deque || (v instanceof PySet && !v.frozen)) fail('TypeError', `unhashable type: '${TYPE(v)}'`); if (v instanceof PySet) return `z(${[...v.m.keys()].sort().join('\u0001')})`; if (v instanceof Obj && find(v.cls, '__hash__') instanceof Fn) return `h${key(call(new Bound(v, find(v.cls, '__hash__')), []))}`; if (v instanceof Obj && v.cls.frozen) return `d${v.cls.name}(${v.cls.fields.map(f => key(v.a.get(f.n))).join('\u0001')})`; return `o${idOf(v)}`; };
    const dget = (d, k) => { const x = d.m.get(key(k)); return x ? x[1] : undefined; }; const dset = (d, k, v) => { const q = key(k), x = d.m.get(q); if (x) x[1] = v; else d.m.set(q, [k, v]); }; const toDict = l => { const d = new Dict(); l.forEach(([k, v]) => dset(d, k, v)); return d; }; const toSet = (l, fr) => { const s = new PySet(fr); l.forEach(v => { const q = key(v); if (!s.m.has(q)) s.m.set(q, v); }); return s; };
    const setItems = s => { const l = [...s.m.values()]; if (l.length > 1 && l.some(v => typeof v === 'string' || v instanceof Tuple || v instanceof Obj)) notes.add('set'); else if (l.length > 1 && l.every(int)) { l.sort((a, b) => (big(a) < big(b) ? -1 : 1)); if (big(l[0]) < 0n || big(l[l.length - 1]) >= (l.length > 4 ? 32n : 8n)) notes.add('set'); } return l; };

    /* text of a value */
    const flo = x => { if (Number.isNaN(x)) return 'nan'; if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf'; if (Object.is(x, -0)) return '-0.0'; const a = Math.abs(x); if (a !== 0 && (a >= 1e16 || a < 1e-4)) { let [m, e] = x.toExponential().split('e'); if (e.length < 3) e = `${e[0]}0${e.slice(1)}`; return `${m}e${e}`; } return Number.isInteger(x) ? `${x}.0` : String(x); };
    const quote = s => { const q = s.includes("'") && !s.includes('"') ? '"' : "'"; return q + s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r').replace(new RegExp(q, 'g'), `\\${q}`) + q; };
    let nest = 0; const repr = v => {
      if (typeof v === 'string') return quote(v); if (typeof v === 'bigint') return v.toString(); if (typeof v === 'boolean') return v ? 'True' : 'False'; if (v === null || v === undefined) return 'None'; if (typeof v === 'number') return flo(v); if (nest > 30) return '...';
      nest++; try {
        if (Array.isArray(v)) return `[${v.map(repr).join(', ')}]`; if (v instanceof Tuple) return v.type ? `${v.type.name}(${v.items.map((x, i) => `${v.type.fields[i]}=${repr(x)}`).join(', ')})` : v.items.length === 1 ? `(${repr(v.items[0])},)` : `(${v.items.map(repr).join(', ')})`;
        if (v instanceof Dict) { const l = v.kind === 'Counter' ? [...v.m.values()].map((x, i) => [...x, i]).sort((a, b) => (less(b[1], a[1]) ? -1 : less(a[1], b[1]) ? 1 : a[2] - b[2])) : [...v.m.values()]; const t = `{${l.map(([k, x]) => `${repr(k)}: ${repr(x)}`).join(', ')}}`; return v.kind === 'defaultdict' ? `defaultdict(${v.make ? repr(v.make) : 'None'}, ${t})` : v.kind === 'Counter' ? (l.length ? `Counter(${t})` : 'Counter()') : v.kind === 'OrderedDict' ? (l.length ? `OrderedDict(${t})` : 'OrderedDict()') : t; }
        if (v instanceof PySet) { const t = setItems(v).map(repr).join(', '); return v.frozen ? `frozenset(${t ? `{${t}}` : ''})` : t ? `{${t}}` : 'set()'; } if (v instanceof Range) return `range(${v.a}, ${v.b}${v.s === 1n ? '' : `, ${v.s}`})`; if (v instanceof Deque) return `deque([${v.items.map(repr).join(', ')}]${v.max ? `, maxlen=${v.max}` : ''})`;
        if (v instanceof Obj) { const r = find(v.cls, '__repr__'); if (r) return str(call(new Bound(v, r), [])); if (isSub(v.cls, E.BaseException)) return `${v.cls.name}(${(v.a.get('args') || new Tuple([])).items.map(repr).join(', ')})`; if (v.cls.fields) return `${v.cls.name}(${v.cls.fields.map(f => `${f.n}=${repr(v.a.get(f.n))}`).join(', ')})`; if (v.cls.members) return `<${v.cls.name}.${v.a.get('name')}: ${repr(v.a.get('value'))}>`; notes.add('address'); return `<__main__.${v.cls.name} object at 0x7f3c2a10>`; }
        if (v instanceof Cls) return v.err && E[v.name] === v ? `<class '${v.name}'>` : v.members ? `<enum '${v.name}'>` : `<class '__main__.${v.name}'>`; if (v instanceof Builtin && v.type) return `<class '${v.name}'>`; if (v instanceof Builtin) return `<built-in function ${v.name}>`; notes.add('address'); if (v instanceof Fn) return `<function ${v.name} at 0x7f3c2a10>`; if (v instanceof Bound) return `<bound method ${v.fn.name}>`; return `<${TYPE(v)} object at 0x7f3c2a10>`;
      } finally { nest--; }
    };
    const str = v => { if (typeof v === 'string') return v; if (v instanceof Obj) { const s = find(v.cls, '__str__'); if (s) return str(call(new Bound(v, s), [])); if (isSub(v.cls, E.BaseException)) { const a = (v.a.get('args') || new Tuple([])).items; return !a.length ? '' : a.length === 2 && isSub(v.cls, E.OSError) ? `[Errno ${str(a[0])}] ${str(a[1])}` : a.length === 1 ? (isSub(v.cls, E.KeyError) ? repr(a[0]) : str(a[0])) : repr(new Tuple(a)); } if (v.cls.members) return v.cls.plain ? str(v.a.get('value')) : `${v.cls.name}.${v.a.get('name')}`; } return repr(v); };

    /* numbers */
    // an exact half goes to the even digit, as in Python
    const fixed = (x, f) => { if (!Number.isFinite(x)) return flo(x); if (f <= 20 && Number.isInteger(x * 2 ** (f + 1)) && !Number.isInteger(x * 2 ** f)) { const up = x.toFixed(f), d = Number(up[up.length - 1]); if (d % 2) { const s = BigInt(up.replace('.', '')) - (x < 0 ? -1n : 1n); const neg = s < 0n || (x < 0 && s === 0n), t = (neg ? -s : s).toString().padStart(f + 1, '0'); return `${neg ? '-' : ''}${f ? `${t.slice(0, -f)}.${t.slice(-f)}` : t}`; } } if (Math.abs(x) >= 1e21) return BigInt(x).toString() + (f ? `.${'0'.repeat(f)}` : ''); return Object.is(x, -0) ? `-${(0).toFixed(f)}` : x.toFixed(f); };
    const group = (s, by) => s.replace(/^(-?)(\d+)/, (x, m, d) => m + d.replace(/\B(?=(\d{3})+(?!\d))/g, by));
    const format = (v, spec) => {
      if (!spec) return str(v); if (v instanceof Obj && find(v.cls, '__format__')) return str(call(new Bound(v, find(v.cls, '__format__')), [spec])); const m = /^(?:(.)?([<>=^]))?([-+ ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([a-zA-Z%])?$/.exec(spec); if (!m) fail('ValueError', `Invalid format specifier '${spec}' for object of type '${TYPE(v)}'`); let [, fill, al, sign, alt, zero, w, by, pr, t] = m; let s;
      if (num(v) && !(typeof v === 'boolean' && !t)) {
        if (typeof v !== 'number' && (!t || t === 'd' || t === 'n' || 'xXbo'.includes(t))) { if (pr) fail('ValueError', 'Precision not allowed in integer format specifier'); const n = big(v), r = { x: 16, X: 16, b: 2, o: 8 }[t]; s = r ? (n < 0n ? '-' : '') + (alt ? `0${t}` : '') + (n < 0n ? -n : n).toString(r) : n.toString(); if (t === 'X') s = s.toUpperCase(); } else {
          const x = Number(typeof v === 'number' ? v : big(v)); if (t === 'd') fail('ValueError', `Unknown format code 'd' for object of type '${TYPE(v)}'`); if (t === '%') s = `${fixed(x * 100, pr ? +pr : 6)}%`; else if (t === 'e' || t === 'E') { s = x.toExponential(pr ? +pr : 6).replace(/e([+-])(\d)$/, 'e$10$2'); if (t === 'E') s = s.toUpperCase(); } else if (t === 'g' || (!t && pr)) { const p = +pr || 6; s = x === 0 ? '0' : (() => { const e = Math.floor(Math.log10(Math.abs(Number(x.toPrecision(p))))); return e < -4 || e >= p ? x.toExponential(p - 1).replace(/\.?0+e/, 'e').replace(/e([+-])(\d)$/, 'e$10$2') : fixed(x, Math.max(0, p - 1 - e)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); })(); if (!t && Number.isInteger(x) && !/[.e]/.test(s)) s += '.0'; } else if (t === 'f' || t === 'F') s = fixed(x, pr === undefined ? 6 : +pr); else if (!t) s = flo(x); else fail('ValueError', `Unknown format code '${t}' for object of type '${TYPE(v)}'`);
        }
        if (by) s = group(s, by); if (sign && sign !== '-' && !s.startsWith('-')) s = (sign === '+' ? '+' : ' ') + s; if (!al) al = '>'; if (zero && !fill) { fill = '0'; al = '='; }
      } else { if (t && t !== 's') fail('ValueError', `Unknown format code '${t}' for object of type '${TYPE(v)}'`); s = str(v); if (pr !== undefined) s = [...s].slice(0, +pr).join(''); if (!al) al = '<'; if (zero && !fill) fill = '0'; }
      const pad = (+w || 0) - [...s].length; if (pad <= 0) return s; const c = fill || ' '; if (al === '<') return s + c.repeat(pad); if (al === '^') return c.repeat(Math.floor(pad / 2)) + s + c.repeat(Math.ceil(pad / 2)); if (al === '=') { const g = /^[-+ ]/.test(s) ? s[0] : ''; return g + c.repeat(pad) + s.slice(g.length); } return c.repeat(pad) + s;
    };
    const percent = (s, v) => { const l = v instanceof Tuple ? v.items : [v]; let i = 0; return s.replace(/%(?:\((\w+)\))?([-+ 0]*)(\d+)?(?:\.(\d+))?([sdifrgexX%])/g, (x, k, fl, w, p, t) => { if (t === '%') return '%'; const a = k ? dget(v, k) : l[i++]; if (a === undefined) fail('TypeError', 'not enough arguments for format string'); if ('dif'.includes(t) && !num(a)) fail('TypeError', `%${t} format: a real number is required, not ${TYPE(a)}`); const c = t === 's' ? (p ? str(a).slice(0, +p) : str(a)) : t === 'r' ? repr(a) : 'di'.includes(t) ? format(typeof a === 'number' ? BigInt(Math.trunc(a)) : a, fl.includes('+') ? '+d' : 'd') : format(typeof a === 'number' ? a : Number(big(a)), `.${p === undefined ? 6 : p}${t}`); const n = (+w || 0) - c.length; return n <= 0 ? c : fl.includes('-') ? c + ' '.repeat(n) : fl.includes('0') && t !== 's' ? (c[0] === '-' ? `-${'0'.repeat(n)}${c.slice(1)}` : '0'.repeat(n) + c) : ' '.repeat(n) + c; }); };

    const truthy = v => { if (typeof v === 'boolean') return v; if (v === null || v === undefined) return false; if (typeof v === 'bigint') return v !== 0n; if (typeof v === 'number') return v !== 0; if (typeof v === 'string') return v.length > 0; if (Array.isArray(v)) return v.length > 0; if (v instanceof Tuple || v instanceof Deque) return v.items.length > 0; if (v instanceof Dict || v instanceof PySet) return v.m.size > 0; if (v instanceof Range) return v.size > 0; if (v instanceof Obj) { const b = find(v.cls, '__bool__'); if (b) return truthy(call(new Bound(v, b), [])); const l = find(v.cls, '__len__'); if (l) return truthy(call(new Bound(v, l), [])); } return true; };
    const equal = (a, b) => { if (a === b) return true; if (num(a) && num(b)) return int(a) && int(b) ? big(a) === big(b) : Number(typeof a === 'number' ? a : big(a)) === Number(typeof b === 'number' ? b : big(b)); if (a instanceof Obj || b instanceof Obj) { const [x, y] = a instanceof Obj ? [a, b] : [b, a]; const e = find(x.cls, '__eq__'); if (e) return truthy(call(new Bound(x, e), [y])); if (x.cls.fields && y instanceof Obj && y.cls === x.cls) return x.cls.fields.every(f => equal(x.a.get(f.n), y.a.get(f.n))); return !!x.cls.plain && equal(x.a.get('value'), y); } if (a === null || b === null || typeof a !== typeof b) return false; if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i])); if (a instanceof Tuple || a instanceof Deque) return a.constructor === b.constructor && a.items.length === b.items.length && a.items.every((x, i) => equal(x, b.items[i])); if (a instanceof Dict) return b instanceof Dict && a.m.size === b.m.size && [...a.m].every(([k, [, v]]) => b.m.has(k) && equal(v, b.m.get(k)[1])); if (a instanceof PySet) return b instanceof PySet && a.m.size === b.m.size && [...a.m.keys()].every(k => b.m.has(k)); if (a instanceof Range) return b instanceof Range && a.a === b.a && a.b === b.b && a.s === b.s; return false; };
    const less = (a, b, op = '<') => { if (num(a) && num(b)) return int(a) && int(b) ? big(a) < big(b) : Number(typeof a === 'number' ? a : big(a)) < Number(typeof b === 'number' ? b : big(b)); if (typeof a === 'string' && typeof b === 'string') { const x = [...a], y = [...b]; for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i].codePointAt(0) < y[i].codePointAt(0); return x.length < y.length; } const l = v => (Array.isArray(v) ? v : v instanceof Tuple ? v.items : null); if (l(a) && l(b) && Array.isArray(a) === Array.isArray(b)) { const x = l(a), y = l(b); for (let i = 0; i < Math.min(x.length, y.length); i++) if (!equal(x[i], y[i])) return less(x[i], y[i], op); return x.length < y.length; } if (a instanceof PySet && b instanceof PySet) return a.m.size < b.m.size && [...a.m.keys()].every(k => b.m.has(k)); if (a instanceof Obj) { const f = find(a.cls, '__lt__'); if (f) return truthy(call(new Bound(a, f), [b])); } if (b instanceof Obj) { const f = find(b.cls, '__gt__'); if (f) return truthy(call(new Bound(b, f), [a])); } return fail('TypeError', `'${op}' not supported between instances of '${TYPE(a)}' and '${TYPE(b)}'`); };
    const compare = (op, a, b) => { if (op === '==') return equal(a, b); if (op === '!=') return !equal(a, b); if (op === 'is') return a === b || (int(a) && typeof a === typeof b && a === b); if (op === 'is not') return a !== b; if (op === 'in') return has(b, a); if (op === 'not in') return !has(b, a); if (typeof a === 'number' && Number.isNaN(a)) return false; if (typeof b === 'number' && Number.isNaN(b)) return false; const D = { '<=': '__le__', '>=': '__ge__', '>': '__gt__' }[op]; if (a instanceof Obj && D && find(a.cls, D)) return truthy(call(new Bound(a, find(a.cls, D)), [b])); if (op === '<') return less(a, b, op); if (op === '>') { if (!(num(a) && num(b)) && TYPE(a) !== TYPE(b)) fail('TypeError', `'>' not supported between instances of '${TYPE(a)}' and '${TYPE(b)}'`); return less(b, a, op); } if (op === '<=') return equal(a, b) || less(a, b, op); if (!(num(a) && num(b)) && TYPE(a) !== TYPE(b)) fail('TypeError', `'>=' not supported between instances of '${TYPE(a)}' and '${TYPE(b)}'`); return equal(a, b) || less(b, a, op); };
    const has = (c, v) => { if (typeof c === 'string') { if (typeof v !== 'string') fail('TypeError', `'in <string>' requires string as left operand, not ${TYPE(v)}`); return c.includes(v); } if (c instanceof Dict || c instanceof PySet) return c.m.has(key(v)); if (c instanceof Obj) { const f = find(c.cls, '__contains__'); if (f) return truthy(call(new Bound(c, f), [v])); } return list(c, `argument of type '${TYPE(c)}' is not iterable`).some(x => equal(x, v)); };

    /* lists of all kinds */
    const chars = s => [...s]; const list = (v, msg) => { if (Array.isArray(v)) return v; if (v instanceof Tuple || v instanceof Deque) return v.items; if (typeof v === 'string') return chars(v); if (v instanceof Dict) return [...v.m.values()].map(x => x[0]); if (v instanceof PySet) return setItems(v); if (v instanceof Range) { if (v.size > 200000) { const e = new Unknown('long'); e.long = true; throw e; } return Array.from({ length: v.size }, (x, i) => v.a + BigInt(i) * v.s); } if (v instanceof Iter) { const l = []; for (;;) { tick(); const n = v.it(); if (n.done) return l; l.push(n.value); } } if (v instanceof Cls && v.members) return v.members; if (v instanceof Obj) { const f = find(v.cls, '__iter__'); if (f) { const x = call(new Bound(v, f), []); return x === v ? list(nexts(v)) : list(x); } const g = find(v.cls, '__getitem__'); if (g) { const l = []; for (let i = 0n; ; i++) { tick(); try { l.push(call(new Bound(v, g), [i])); } catch (e) { if (e instanceof Raised && isSub(e.obj.cls, E.IndexError)) return l; throw e; } } } } return fail('TypeError', msg || `'${TYPE(v)}' object is not iterable`); };
    const nexts = o => new Iter(() => { try { return { value: call(new Bound(o, find(o.cls, '__next__')), []) }; } catch (e) { if (e instanceof Raised && isSub(e.obj.cls, E.StopIteration)) return { done: true }; throw e; } }, 'iterator');
    const iter = (v, name = 'iterator') => { if (v instanceof Iter) return v; const l = list(v); let i = 0; return new Iter(() => (i < l.length ? { value: l[i++] } : { done: true }), name); };
    const lazy = (l, name) => iter(l, name); const len = v => { if (typeof v === 'string') return chars(v).length; if (Array.isArray(v)) return v.length; if (v instanceof Tuple || v instanceof Deque) return v.items.length; if (v instanceof Dict || v instanceof PySet) return v.m.size; if (v instanceof Range) return v.size; if (v instanceof Cls && v.members) return v.members.length; if (v instanceof Obj && find(v.cls, '__len__')) return Number(call(new Bound(v, find(v.cls, '__len__')), [])); return fail('TypeError', `object of type '${TYPE(v)}' has no len()`); };
    const index = v => { if (int(v)) return Number(big(v)); return fail('TypeError', `'${TYPE(v)}' object cannot be interpreted as an integer`); };
    const cutOf = (n, s) => { const st = s.s === null || s.s === undefined ? 1 : index(s.s); if (!st) fail('ValueError', 'slice step cannot be zero'); const fix = (v, d) => { if (v === null || v === undefined) return d; let x = index(v); if (x < 0) x = Math.max(x + n, st < 0 ? -1 : 0); return Math.min(x, st < 0 ? n - 1 : n); }; const a = fix(s.a, st < 0 ? n - 1 : 0), b = fix(s.b, st < 0 ? -1 : n); const l = []; for (let i = a; st > 0 ? i < b : i > b; i += st) l.push(i); return { l, a, b, st }; };
    class Slice { constructor(a, b, s) { this.a = a; this.b = b; this.s = s; } }
    const at = (v, i) => {
      if (v instanceof Dict) { const x = dget(v, i); if (x !== undefined) return x; if (v.kind === 'Counter') return 0n; if (v.kind === 'environ' && !opt.env) return setting(i); if (v.make) { const n = call(v.make, []); dset(v, i, n); return n; } return fail('KeyError', i); } if (v instanceof Obj) { const f = find(v.cls, '__getitem__'); if (f) return call(new Bound(v, f), [i]); } if (v instanceof Cls && v.members) { const m = v.members.find(x => x.a.get('name') === i); return m || fail('KeyError', i); } if (v instanceof Builtin && v.type) return v; if (v instanceof Mod) return v; if (v instanceof PySet) fail('TypeError', `'${TYPE(v)}' object is not subscriptable`);
      const s = typeof v === 'string'; const l = s ? chars(v) : Array.isArray(v) ? v : v instanceof Tuple || v instanceof Deque ? v.items : v instanceof Range ? list(v) : fail('TypeError', `'${TYPE(v)}' object is not subscriptable`); if (i instanceof Slice) { const r = cutOf(l.length, i).l.map(j => l[j]); return s ? r.join('') : v instanceof Tuple ? new Tuple(r) : r; } if (!int(i)) fail('TypeError', s ? `string indices must be integers, not '${TYPE(i)}'` : `${TYPE(v)} indices must be integers or slices, not ${TYPE(i)}`); let j = index(i); if (j < 0) j += l.length; if (j < 0 || j >= l.length) fail('IndexError', `${s ? 'string' : TYPE(v)} index out of range`); return l[j];
    };
    const putAt = (v, i, x) => { if (v instanceof Dict) { dset(v, i, x); return; } if (v instanceof Obj && find(v.cls, '__setitem__')) { call(new Bound(v, find(v.cls, '__setitem__')), [i, x]); return; } if (!Array.isArray(v) && !(v instanceof Deque)) fail('TypeError', `'${TYPE(v)}' object does not support item assignment`); const l = Array.isArray(v) ? v : v.items; if (i instanceof Slice) { const c = cutOf(l.length, i); const n = [...list(x)]; if (c.st === 1) l.splice(c.a, Math.max(0, c.b - c.a), ...n); else c.l.forEach((j, k) => { l[j] = n[k]; }); return; } let j = index(i); if (j < 0) j += l.length; if (j < 0 || j >= l.length) fail('IndexError', 'list assignment index out of range'); l[j] = x; };

    /* operators */
    const DUNDER = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'truediv', '//': 'floordiv', '%': 'mod', '**': 'pow', '@': 'matmul', '&': 'and', '|': 'or', '^': 'xor' };
    const op2 = (op, a, b, aug) => {
      if (num(a) && num(b)) {
        if (int(a) && int(b)) { const x = big(a), y = big(b); if (op === '+') return x + y; if (op === '-') return x - y; if (op === '*') return x * y; if (op === '/') { if (!y) fail('ZeroDivisionError', 'division by zero'); return Number(x) / Number(y); } if (op === '//' || op === '%') { if (!y) fail('ZeroDivisionError', op === '%' ? 'integer modulo by zero' : 'integer division or modulo by zero'); let q = x / y, r = x % y; if (r && (r < 0n) !== (y < 0n)) { q -= 1n; r += y; } return op === '%' ? r : q; } if (op === '**') { if (y < 0n) { if (!x) fail('ZeroDivisionError', 'zero to a negative power'); return Number(x) ** Number(y); } if (y > 5000n) throw new Unknown('large number'); return x ** y; } const bool = typeof a === 'boolean' && typeof b === 'boolean'; if (op === '&') return bool ? a && b : x & y; if (op === '|') return bool ? a || b : x | y; if (op === '^') return bool ? a !== b : x ^ y; if (op === '<<') return x << y; if (op === '>>') return x >> y; }
        const x = Number(typeof a === 'number' ? a : big(a)), y = Number(typeof b === 'number' ? b : big(b)); if (op === '+') return x + y; if (op === '-') return x - y; if (op === '*') return x * y; if (op === '/') { if (!y) fail('ZeroDivisionError', 'division by zero'); return x / y; } if (op === '//') { if (!y) fail('ZeroDivisionError', 'float floor division by zero'); return Math.floor(x / y); } if (op === '%') { if (!y) fail('ZeroDivisionError', 'float modulo'); const r = x % y; return r && (r < 0) !== (y < 0) ? r + y : r; } if (op === '**') return x ** y;
      }
      if (op === '+' && typeof a === 'string') { if (typeof b !== 'string') fail('TypeError', `can only concatenate str (not "${TYPE(b)}") to str`); return a + b; } if (op === '%' && typeof a === 'string') return percent(a, b);
      if (op === '+' && Array.isArray(a)) { if (aug) { a.push(...list(b)); return a; } if (!Array.isArray(b)) fail('TypeError', `can only concatenate list (not "${TYPE(b)}") to list`); return [...a, ...b]; } if (op === '+' && a instanceof Tuple && b instanceof Tuple) return new Tuple([...a.items, ...b.items]);
      if (op === '*') { const [s, n] = int(b) ? [a, b] : [b, a]; if (int(n)) { const k = Math.max(0, Number(big(n))); if (typeof s === 'string') { if (k * s.length > 100000) throw new Unknown('long'); return s.repeat(k); } if (Array.isArray(s) || s instanceof Tuple) { const l = []; for (let i = 0; i < k; i++) { tick(); l.push(...list(s)); } return Array.isArray(s) ? l : new Tuple(l); } } const q = [a, b].find(x => typeof x === 'string' || Array.isArray(x) || x instanceof Tuple), o = q === a ? b : a; if (q !== undefined && !(o instanceof Obj)) fail('TypeError', `can't multiply sequence by non-int of type '${TYPE(o)}'`); }
      if (a instanceof PySet && b instanceof PySet) { const A = [...a.m.values()], B = [...b.m.values()]; if (op === '|') return toSet([...A, ...B]); if (op === '&') return toSet(A.filter(x => b.m.has(key(x)))); if (op === '-') return toSet(A.filter(x => !b.m.has(key(x)))); if (op === '^') return toSet([...A.filter(x => !b.m.has(key(x))), ...B.filter(x => !a.m.has(key(x)))]); }
      if (a instanceof Dict && b instanceof Dict) { if (op === '|') { const d = toDict([...a.m.values()]); [...b.m.values()].forEach(([k, v]) => dset(d, k, v)); return d; } if (a.kind === 'Counter' && '+-'.includes(op)) { const d = new Dict(); d.kind = 'Counter'; [...a.m.values(), ...b.m.values()].forEach(([k]) => { const n = op2(op, at(a, k), at(b, k)); if (less(0n, n)) dset(d, k, n); }); return d; } }
      const D = DUNDER[op]; if (D && a instanceof Obj) { const f = find(a.cls, `__${D}__`) || (aug && find(a.cls, `__i${D}__`)); if (f) return call(new Bound(a, f), [b]); } if (D && b instanceof Obj) { const f = find(b.cls, `__r${D}__`); if (f) return call(new Bound(b, f), [a]); } if (op === '|' && (a instanceof Builtin || a instanceof Cls || a === null)) return a;
      return fail('TypeError', `unsupported operand type(s) for ${op}${aug ? '=' : op === '**' ? ' or pow()' : ''}: '${TYPE(a)}' and '${TYPE(b)}'`);
    };

    /* names */
    const scope = (up, own, extra) => ({ v: new Map(), up, own, out: extra || new Set() }); const G = scope(null, null);
    const get = (n, s) => { for (let x = s; x; x = x.up) { if (x.cls && x !== s) continue; if (x.v.has(n)) return x.v.get(n); if (x === s && x.own && x.own.has(n)) fail('UnboundLocalError', `cannot access local variable '${n}' where it is not associated with a value`); } if (B.has(n)) return B.get(n); return fail('NameError', `name '${n}' is not defined`); };
    const put = (n, v, s) => { if (s.out.has(n)) { let x = s.up; if (s.glob && s.glob.has(n)) x = G; else while (x && !x.v.has(n)) x = x.up; (x || G).v.set(n, v); } else s.v.set(n, v); };
    const store = (t, v, s) => {
      if (t.k === 'name') put(t.id, v, s); else if (t.k === 'attr') { const o = ev(t.a, s); setAttr(o, t.id, v); } else if (t.k === 'index') putAt(ev(t.a, s), ev(t.b, s), v); else if (t.k === 'tuple' || t.k === 'list') {
        const l = list(v, `cannot unpack non-iterable ${TYPE(v)} object`), st = t.l.findIndex(x => x.k === 'star'); if (st < 0) { if (l.length > t.l.length) fail('ValueError', `too many values to unpack (expected ${t.l.length})`); if (l.length < t.l.length) fail('ValueError', `not enough values to unpack (expected ${t.l.length}, got ${l.length})`); t.l.forEach((x, i) => store(x, l[i], s)); } else { const after = t.l.length - st - 1; if (l.length < t.l.length - 1) fail('ValueError', `not enough values to unpack (expected at least ${t.l.length - 1}, got ${l.length})`); t.l.forEach((x, i) => { if (i < st) store(x, l[i], s); else if (i === st) store(x.a, l.slice(st, l.length - after), s); else store(x, l[l.length - after + (i - st - 1)], s); }); }
      } else throw new Unknown('target');
    };
    const setAttr = (o, n, v) => { if (o instanceof Obj) { if (o.cls.frozen && o.done) fail('AttributeError', `cannot assign to field '${n}'`); const pr = find(o.cls, n); if (pr && pr.prop) { if (!pr.set) fail('AttributeError', `property '${n}' of '${o.cls.name}' object has no setter`); call(new Bound(o, pr.set), [v]); return; } o.a.set(n, v); } else if (o instanceof Cls) o.d.set(n, v); else if (o instanceof Fn) o.attrs.set(n, v); else fail('AttributeError', `'${TYPE(o)}' object has no attribute '${n}'`); };
    const bind = (o, f) => (f && f.prop ? call(new Bound(o, f.get), []) : f && f.stat ? f.fn : f && f.klass ? new Bound(o instanceof Cls ? o : o.cls, f.fn) : f instanceof Fn || (f instanceof Builtin && !f.type) ? new Bound(o, f) : f);
    // what the real Python has and this one does not (REAL): that is no AttributeError, the chat just does not know the result
    const lacks = (type, n) => { if (type && (REAL[type] || '').split(' ').includes(n)) throw new Unknown(`${type}.${n}`); return ''; };
    const attr = (o, n) => {
      if (o && o.prop && n === 'setter') return o.setter;
      if (o instanceof Obj) { if (o.a.has(n)) return o.a.get(n); const f = find(o.cls, n); if (f !== undefined) return bind(o, f); if (n === '__class__') return o.cls; if (n === '__dict__') return toDict([...o.a]); if (o.cls.err || isSub(o.cls, E.BaseException)) { if (n === 'args') return new Tuple([]); } const g = find(o.cls, '__getattr__'); if (g) return call(new Bound(o, g), [n]); return lacks(o.cls.lib && o.cls.name, n) || fail('AttributeError', `'${TYPE(o)}' object has no attribute '${n}'`); }
      if (o instanceof Cls) { if (n === '__name__' || n === '__qualname__') return o.name; const f = find(o, n); if (f !== undefined) return f && f.prop ? f : f && f.stat ? f.fn : f && f.klass ? new Bound(o, f.fn) : f; if (n === '__init__' || n === '__new__') return new Builtin(n, (self, ...a) => { if (self instanceof Obj && isSub(self.cls, E.BaseException)) self.a.set('args', new Tuple(a)); return null; }); if (n === '__members__') return toDict(o.members.map(m => [m.a.get('name'), m])); return lacks(o.lib && o.name, n) || fail('AttributeError', `type object '${o.name}' has no attribute '${n}'`); }
      if (o instanceof Mod) { if (o.d.has(n)) return o.d.get(n); throw new Unknown(`${o.name}.${n}`); } if (o instanceof Fn || o instanceof Builtin) { if (n === '__name__') return o.name; if (n === '__doc__') return o.doc === undefined ? null : o.doc; if (o.attrs && o.attrs.has(n)) return o.attrs.get(n); if (o.type && o.st && o.st[n]) return new Builtin(n, o.st[n]); if (o.prop) throw new Unknown('property'); if (o.type) return lacks(o.name, n) || fail('AttributeError', `type object '${o.name}' has no attribute '${n}'`); } if (o && o.superOf) { const l = mro(o.self instanceof Cls ? o.self : o.self.cls); for (const c of l.slice(l.indexOf(o.superOf) + 1)) if (c.d.has(n)) return bind(o.self, c.d.get(n)); if (n === '__init__') return new Builtin(n, (...a) => { if (isSub(o.self.cls, E.BaseException)) o.self.a.set('args', new Tuple(a)); return null; }); if (n === '__str__' || n === '__repr__') return new Builtin(n, () => (isSub(o.self.cls, E.BaseException) ? str(o.self.a.get('args').items[0] ?? '') : `<__main__.${o.self.cls.name} object>`)); return fail('AttributeError', `'super' object has no attribute '${n}'`); }
      if (n === '__class__') return B.get(TYPE(o)) || null; if (n === '__doc__') return null; if (o instanceof Tuple && o.type) { const i = o.type.fields.indexOf(n); if (i >= 0) return o.items[i]; if (n === '_asdict') return new Builtin(n, () => toDict(o.type.fields.map((f, j) => [f, o.items[j]]))); if (n === '_replace') return new Builtin(n, (...a) => { const kw = kwOf(a); const t = new Tuple(o.items.map((x, j) => (kw.has(o.type.fields[j]) ? kw.get(o.type.fields[j]) : x))); t.type = o.type; return t; }); }
      const M = o === null || o === undefined ? null : typeof o === 'string' ? STR : Array.isArray(o) ? LIST : o instanceof Dict ? DICT : o instanceof PySet ? SET : o instanceof Tuple ? TUPLE : o instanceof Deque ? DEQUE : typeof o === 'number' ? FLOAT : int(o) ? INT : o instanceof Iter ? ITER : null; if (M && Object.prototype.hasOwnProperty.call(M, n)) return new Builtin(n, (...a) => M[n](o, ...a));
      if (o instanceof Range && /^(?:start|stop|step)$/.test(n)) return { start: o.a, stop: o.b, step: o.s }[n]; if (o instanceof Deque && n === 'maxlen') return o.max ? BigInt(o.max) : null; if (num(o) && /^(?:real|imag)$/.test(n)) return n === 'real' ? (typeof o === 'boolean' ? big(o) : o) : int(o) ? 0n : 0; if (int(o) && /^(?:numerator|denominator)$/.test(n)) return n === 'numerator' ? big(o) : 1n;
      return lacks(TYPE(o), n) || fail('AttributeError', `'${TYPE(o)}' object has no attribute '${n}'`);
    };

    /* calls: keyword arguments of built-in functions come as a last argument of the class Kw */
    class Kw { constructor(m) { this.m = m; } has(k) { return this.m.has(k); } get(k, d) { return this.m.has(k) ? this.m.get(k) : d; } } const NOKW = new Kw(new Map()); const kwOf = a => (a[a.length - 1] instanceof Kw ? a.pop() : NOKW);
    const call = (f, args, kw) => {
      tick(); if (f instanceof Bound) return call(f.fn, [f.self, ...args], kw); if (f instanceof Builtin) return f.run(...(kw && kw.size ? [...args, new Kw(kw)] : args));
      if (f instanceof Cls) return create(f, args, kw || new Map()); if (f instanceof Obj && find(f.cls, '__call__')) return call(new Bound(f, find(f.cls, '__call__')), args, kw); if (!(f instanceof Fn)) return fail('TypeError', `'${TYPE(f)}' object is not callable`);
      const s = scope(f.up, f.own, f.out); s.glob = f.glob; s.fn = f; const P = f.params, k2 = new Map(kw || []); const plain = P.filter(x => !x.kind); const missing = [];
      if (args.length > plain.length && !P.some(x => x.kind === '*')) fail('TypeError', `${f.qual || f.name}() takes ${plain.some(x => x.def) ? `from ${plain.filter(x => !x.def).length} to ` : ''}${plain.length} positional argument${plain.length === 1 ? '' : 's'} but ${args.length} ${args.length === 1 ? 'was' : 'were'} given`);
      plain.forEach((x, i) => { if (i < args.length) { if (k2.has(x.n)) fail('TypeError', `${f.qual || f.name}() got multiple values for argument '${x.n}'`); s.v.set(x.n, args[i]); } else if (k2.has(x.n)) { s.v.set(x.n, k2.get(x.n)); k2.delete(x.n); } else if (x.def) s.v.set(x.n, x.value); else missing.push(x.n); });
      if (k2.size && !P.some(x => x.kind === '**')) { const odd = [...k2.keys()].find(k => !P.some(x => x.n === k)); if (odd) fail('TypeError', `${f.qual || f.name}() got an unexpected keyword argument '${odd}'`); }
      if (missing.length) fail('TypeError', `${f.qual || f.name}() missing ${missing.length} required positional argument${missing.length > 1 ? 's' : ''}: ${missing.map(x => `'${x}'`).join(missing.length === 2 ? ' and ' : ', ').replace(/, (?='[^']*'$)/, missing.length > 2 ? ', and ' : ', ')}`);
      P.filter(x => x.kind).forEach(x => { if (x.kind === '*') s.v.set(x.n, new Tuple(args.slice(plain.length))); else if (x.kind === 'key') { if (k2.has(x.n)) { s.v.set(x.n, k2.get(x.n)); k2.delete(x.n); } else if (x.def) s.v.set(x.n, x.value); else fail('TypeError', `${f.qual || f.name}() missing 1 required keyword-only argument: '${x.n}'`); } }); const rest = P.find(x => x.kind === '**'); if (rest) s.v.set(rest.n, toDict([...k2])); else if (k2.size) fail('TypeError', `${f.qual || f.name}() got an unexpected keyword argument '${[...k2.keys()][0]}'`);
      if (f.expr) return ev(f.expr, s); if (++depth > 990) { depth = 0; fail('RecursionError', 'maximum recursion depth exceeded'); } const l0 = line;
      if (f.gen) { depth--; let l = null, i = 0; return new Iter(() => { if (!l) { s.yields = []; exec(f.body, s); l = s.yields; } return i < l.length ? { value: l[i++] } : { done: true }; }, 'generator'); }
      if (f.lib) { try { const r = exec(f.body, s); depth--; line = l0; return r && r.kind === 'return' ? r.value : null; } catch (e) { if (e instanceof Raised) { e.line = l0; e.at = null; } throw e; } }
      const r = exec(f.body, s); depth--; line = l0; return r && r.kind === 'return' ? r.value : null;
    };
    const create = (c, args, kw) => {
      if (c.members) { const m = c.members.find(x => equal(x.a.get('value'), args[0])); return m || fail('ValueError', `${repr(args[0])} is not a valid ${c.name}`); } const abs = mro(c).flatMap(x => [...x.d]).filter(([n, v]) => v && v.abstract && find(c, n) === v).map(x => x[0]); if (abs.length) fail('TypeError', `Can't instantiate abstract class ${c.name} without an implementation for abstract method${abs.length > 1 ? 's' : ''} ${abs.map(x => `'${x}'`).join(', ')}`);
      const o = new Obj(c); const ini = find(c, '__init__'); if (isSub(c, E.BaseException)) o.a.set('args', new Tuple(args)); if (ini) call(new Bound(o, ini), args, kw); else if (c.fields) { const F2 = c.fields; if (args.length > F2.length) fail('TypeError', `${c.name}.__init__() takes ${F2.length + 1} positional arguments but ${args.length + 1} were given`); const miss = []; F2.forEach((f, i) => { if (i < args.length) o.a.set(f.n, args[i]); else if (kw.has(f.n)) { o.a.set(f.n, kw.get(f.n)); } else if (f.make) o.a.set(f.n, call(f.make, [])); else if (f.def !== undefined) o.a.set(f.n, f.def); else miss.push(f.n); }); if (miss.length) fail('TypeError', `${c.name}.__init__() missing ${miss.length} required positional argument${miss.length > 1 ? 's' : ''}: ${miss.map(x => `'${x}'`).join(miss.length === 2 ? ' and ' : ', ')}`); [...kw.keys()].forEach(k => { if (!F2.some(f => f.n === k)) fail('TypeError', `${c.name}.__init__() got an unexpected keyword argument '${k}'`); }); const post = find(c, '__post_init__'); if (post) call(new Bound(o, post), []); } else if (args.length && !isSub(c, E.BaseException)) fail('TypeError', `${c.name}() takes no arguments`); o.done = true; return o;
    };

    /* expressions */
    const each = (g, s, fn, i = 0) => { if (i === g.length) { fn(s); return; } const it = iter(ev(g[i].from, s)); for (;;) { tick(); const n = it.it(); if (n.done) return; store(g[i].to, n.value, s); if (g[i].ifs.every(c => truthy(ev(c, s)))) each(g, s, fn, i + 1); } };
    const ev = (e, s) => {
      switch (e.k) {
        case 'val': return e.v; case 'name': return get(e.id, s);
        case 'fstr': return e.parts.map(p => piece(p, s)).join('');
        case 'bin': return op2(e.op, ev(e.a, s), ev(e.b, s));
        case 'un': { const v = ev(e.a, s); if (v instanceof Obj && e.op === '-' && find(v.cls, '__neg__')) return call(new Bound(v, find(v.cls, '__neg__')), []); if (!num(v)) fail('TypeError', `bad operand type for unary ${e.op}: '${TYPE(v)}'`); return e.op === '-' ? (typeof v === 'number' ? -v : -big(v)) : e.op === '+' ? (typeof v === 'number' ? v : big(v)) : ~big(v); }
        case 'cmp': { let a = ev(e.a, s); for (const [op, b0] of e.ops) { const b = ev(b0, s); if (!compare(op, a, b)) return false; a = b; } return true; }
        case 'not': return !truthy(ev(e.a, s)); case 'and': { const a = ev(e.a, s); return truthy(a) ? ev(e.b, s) : a; } case 'or': { const a = ev(e.a, s); return truthy(a) ? a : ev(e.b, s); }
        case 'cond': return truthy(ev(e.c, s)) ? ev(e.a, s) : ev(e.b, s); case 'walrus': { const v = ev(e.a, s); let x = s; while (x.comp) x = x.up; put(e.id, v, x); return v; }
        case 'tuple': return new Tuple(items(e.l, s)); case 'list': return items(e.l, s); case 'set': return toSet(items(e.l, s)); case 'dict': { const d = new Dict(); e.l.forEach(([k, v]) => { if (k) { const q = ev(k, s); dset(d, q, ev(v, s)); } else { const x = ev(v, s); if (!(x instanceof Dict)) fail('TypeError', `'${TYPE(x)}' object is not a mapping`); [...x.m.values()].forEach(([a, b]) => dset(d, a, b)); } }); return d; }
        case 'comp': { const c = scope(s, null); c.comp = true; if (e.kind === 'dict') { const d = new Dict(); each(e.g, c, x => dset(d, ev(e.a, x), ev(e.b, x))); return d; } if (e.kind === 'gen' && e.g.length === 1) { let it = null; return new Iter(() => { if (!it) it = iter(ev(e.g[0].from, c)); for (;;) { tick(); const n = it.it(); if (n.done) return n; store(e.g[0].to, n.value, c); if (e.g[0].ifs.every(q => truthy(ev(q, c)))) return { value: ev(e.a, c) }; } }, 'generator'); } const l = []; each(e.g, c, x => l.push(ev(e.a, x))); return e.kind === 'set' ? toSet(l) : e.kind === 'gen' ? lazy(l, 'generator') : l; }
        case 'attr': return attr(ev(e.a, s), e.id); case 'index': return at(ev(e.a, s), ev(e.b, s)); case 'slice': return new Slice(e.a ? ev(e.a, s) : null, e.b ? ev(e.b, s) : null, e.s ? ev(e.s, s) : null);
        case 'lambda': return makeFn('<lambda>', e.params, null, s, e.body);
        case 'yield': { let x = s; while (x && !x.yields) x = x.up; if (!x) throw new Unknown('yield'); if (e.from) x.yields.push(...list(ev(e.a, s))); else x.yields.push(e.a ? ev(e.a, s) : null); if (x.yields.length > 5000) { const q = new Unknown('long'); q.long = true; throw q; } return null; }
        case 'call': {
          if (e.f.k === 'name' && e.f.id === 'super' && !e.args.length) { let x = s; while (x && !(x.fn && x.fn.owner)) x = x.up; if (!x) throw new Unknown('super'); return { superOf: x.fn.owner, self: x.v.get(x.fn.params[0].n) }; }
          const f = ev(e.f, s); const a = items(e.args, s); const kw = new Map(); e.kw.forEach(([k, v]) => { if (k) kw.set(k, ev(v, s)); else [...ev(v, s).m.values()].forEach(([q, x]) => kw.set(q, x)); }); line = e.line; return call(f, a, kw);
        }
        default: throw new Unknown(e.k);
      }
    };
    const piece = (p, s) => { if (typeof p === 'string') return p; const v = ev(p.e, s); const x = p.conv === 'r' ? repr(v) : p.conv === 's' ? str(v) : v; return p.spec ? format(x, p.spec.map(q => piece(q, s)).join('')) : str(x); };
    const items = (l, s) => { const r = []; l.forEach(x => { if (x.k === 'star') r.push(...list(ev(x.a, s))); else r.push(ev(x, s)); }); return r; };
    let lib = false; const makeFn = (name, params, body, s, expr, async1) => { const info = body ? assigned(body) : { own: new Set(), out: new Set(), gen: false }; params.forEach(x => info.own.add(x.n)); const glob = new Set(); (body || []).forEach(x => { if (x.k === 'global') x.l.forEach(n => glob.add(n)); }); const f = new Fn({ name, params: params.map(x => ({ ...x, value: x.def ? ev(x.def, s) : undefined })), body, expr, up: s.cls ? s.up : s, own: info.own, out: info.out, glob, gen: info.gen, async: async1, lib }); if (body && body[0] && body[0].k === 'expr' && body[0].a.k === 'val' && typeof body[0].a.v === 'string') f.doc = body[0].a.v; if (info.gen && /print/.test(JSON.stringify(body, (k, v) => (typeof v === 'bigint' ? 0 : v)))) f.loud = true; return f; };

    /* statements */
    const matches = (e, t) => (t === null || t === undefined ? true : t instanceof Tuple ? t.items.some(x => matches(e, x)) : t instanceof Cls && isSub(e.obj.cls, t));
    // opt.states: one row for each executed line, with the variables that it changed and what it printed
    const noted = (x, s) => { if (opt.states.length > 120 || !/^(?:set|aug|ann|expr|return|raise|del|assert)$/.test(x.k)) return one(x, s); const old = valuesOf(s), n = out.length; const row = { line: x.line, fn: s.fn ? s.fn.name : '', vars: {}, out: '' }; opt.states.push(row); const r = one(x, s), now = valuesOf(s); Object.keys(now).forEach(k => { if (now[k] !== old[k]) row.vars[k] = now[k]; }); row.out = out.slice(n).join(''); if (r && r.kind === 'return') row.back = text0(r.value); return r; };
    // an error remembers the scope in which it came up, for the values of its variables
    const exec = (l, s) => { try { for (const x of l) { const r = opt.states && !lib ? noted(x, s) : one(x, s); if (r) return r; } return null; } catch (e) { if (e instanceof Raised && !e.at) e.at = s; throw e; } };
    const look = (x, s) => { if (opt.trace.length > 80) return; const vars = {}; s.v.forEach((v, k) => { if (v instanceof Fn || v instanceof Builtin || v instanceof Mod || v instanceof Cls || /^_/.test(k)) return; const t = repr(v); vars[k] = t.length > 60 ? `${t.slice(0, 57)}...` : t; }); opt.trace.push({ line: x.line, vars, out: out.length, fn: s.fn ? s.fn.name : '' }); };
    const loop = (x, s, next) => { for (;;) { tick(x.line); if (!next()) break; const r = exec(x.body, s); if (opt.trace) look(x, s); if (r) { if (r.kind === 'break') return null; if (r.kind === 'return') return r; } } return x.other ? exec(x.other, s) : null; };
    const one = (x, s) => {
      tick(x.line);
      switch (x.k) {
        case 'expr': { const v = ev(x.a, s); if (opt.last && s === G) opt.last.v = v; return null; } case 'pass': return null; case 'break': case 'continue': return new Jump(x.k); case 'return': return new Jump('return', x.a ? ev(x.a, s) : null);
        case 'set': { const v = ev(x.a, s); x.to.forEach(t => store(t, v, s)); return null; } case 'ann': if (x.a) store(x.to, ev(x.a, s), s); if (s.cls && x.to.k === 'name') s.types.push({ n: x.to.id }); return null;
        case 'aug': { if (x.to.k === 'name') { store(x.to, op2(x.op, get(x.to.id, s), ev(x.a, s), true), s); return null; } const o = ev(x.to.a, s); if (x.to.k === 'attr') setAttr(o, x.to.id, op2(x.op, attr(o, x.to.id), ev(x.a, s), true)); else { const i = ev(x.to.b, s); putAt(o, i, op2(x.op, at(o, i), ev(x.a, s), true)); } return null; }
        case 'if': for (const [c, b] of x.l) if (truthy(ev(c, s))) return exec(b, s); return x.other ? exec(x.other, s) : null;
        case 'while': return loop(x, s, () => truthy(ev(x.c, s))); case 'for': { const from = ev(x.from, s); const live = Array.isArray(from); let i = 0; const it = live ? null : iter(from); return loop(x, s, () => { if (live) { if (i >= from.length) return false; store(x.to, from[i++], s); return true; } const n = it.it(); if (n.done) return false; store(x.to, n.value, s); return true; }); }
        case 'def': { let f = makeFn(x.id, x.params, x.body, s, null, x.async); if (f.loud) throw new Unknown('generator'); if (s.cls) { f.owner = s.cls; f.qual = `${s.cls.name}.${x.id}`; } [...x.deco].reverse().forEach(d => { f = call(ev(d, s), [f]); }); put(x.id, f, s); return null; }
        case 'class': return klass(x, s); case 'global': case 'nonlocal': return null;
        case 'del': x.l.forEach(t => { if (t.k === 'name') { if (!s.v.delete(t.id)) fail('NameError', `name '${t.id}' is not defined`); } else if (t.k === 'index') { const o = ev(t.a, s), i = ev(t.b, s); if (o instanceof Dict) { if (!o.m.delete(key(i))) fail('KeyError', i); } else if (Array.isArray(o)) { if (i instanceof Slice) { const c = new Set(cutOf(o.length, i).l); o.splice(0, o.length, ...o.filter((q, j) => !c.has(j))); } else { let j = index(i); if (j < 0) j += o.length; if (j < 0 || j >= o.length) fail('IndexError', 'list assignment index out of range'); o.splice(j, 1); } } else throw new Unknown('del'); } else if (t.k === 'attr') { const o = ev(t.a, s); if (!(o instanceof Obj) || !o.a.delete(t.id)) throw new Unknown('del'); } else throw new Unknown('del'); }); return null;
        case 'assert': if (!truthy(ev(x.a, s))) { if (x.b) fail('AssertionError', ev(x.b, s)); fail('AssertionError'); } return null;
        case 'raise': { if (!x.a) { if (!now.length) fail('RuntimeError', 'No active exception to reraise'); throw now[now.length - 1]; } let v = ev(x.a, s); if (v instanceof Cls) v = create(v, [], new Map()); if (!(v instanceof Obj) || !isSub(v.cls, E.BaseException)) fail('TypeError', 'exceptions must derive from BaseException'); throw new Raised(v, x.line); }
        case 'try': return attempt(x, s); case 'import': x.l.forEach(([m, as]) => { const q = module(m); put(as || m.split('.')[0], as ? q : module(m.split('.')[0]), s); }); return null;
        case 'from': { if (x.m === '__future__') return null; const q = module(x.m); x.l.forEach(([n, as]) => { if (n === '*') { [...q.d].forEach(([a, b]) => put(a, b, s)); return; } if (!q.d.has(n)) { if (q.any) { put(as || n, q.any(n), s); return; } throw new Unknown(`${x.m}.${n}`); } put(as || n, q.d.get(n), s); }); return null; }
        case 'with': { const open = []; x.l.forEach(([a, t]) => { const o = ev(a, s); if (!(o instanceof Obj) || !find(o.cls, '__enter__')) throw new Unknown('with'); const v = call(new Bound(o, find(o.cls, '__enter__')), []); if (t) store(t, v, s); open.push(o); }); let r = null; try { r = exec(x.body, s); } catch (e) { if (!(e instanceof Raised)) throw e; let quiet = false; while (open.length) { const o = open.pop(); quiet = truthy(call(new Bound(o, find(o.cls, '__exit__')), [e.obj.cls, e.obj, null])) || quiet; } if (!quiet) throw e; return null; } while (open.length) { const o = open.pop(); call(new Bound(o, find(o.cls, '__exit__')), [null, null, null]); } return r; }
        default: throw new Unknown(x.k);
      }
    };
    const now = []; const attempt = (x, s) => {
      let r = null; try { const d0 = depth; try { r = exec(x.body, s); if (!r && x.other) r = exec(x.other, s); } catch (e) { if (!(e instanceof Raised)) throw e; depth = d0; const h = x.l.find(y => matches(e, y.type ? ev(y.type, s) : null)); if (!h) throw e; if (h.as) put(h.as, e.obj, s); now.push(e); try { r = exec(h.body, s); } finally { now.pop(); if (h.as) s.v.delete(h.as); } } } catch (e) { if (x.last && !(e instanceof Unknown)) { const z = exec(x.last, s); if (z) return z; } throw e; } if (x.last) { const z = exec(x.last, s); if (z) return z; } return r;
    };
    const klass = (x, s) => {
      const bases = x.bases.map(b => ev(b, s)).filter(b => b instanceof Cls); if (x.bases.length !== bases.length) { if (x.bases.some(b => { const v = ev(b, s); return !(v instanceof Cls) && !(v instanceof Mod) && !(v && v.tuple) && !(v instanceof Builtin && /^(?:str|int|Generic|Protocol|TypedDict|NamedTuple)$/.test(v.name)); })) throw new Unknown('base class'); if (x.bases.some(b => /^(?:dict|list|set)$/.test(b.id || ''))) throw new Unknown('base class'); } if (x.kw.length && !x.kw.every(([k]) => k === 'metaclass')) throw new Unknown('class');
      let c = new Cls(x.id, bases.length ? bases : [object]); c.lib = lib; const sc = scope(s, null); sc.cls = c; sc.types = []; exec(x.body, sc); sc.v.forEach((v, k) => c.d.set(k, v)); c.types = sc.types; const named = x.bases.some(b => b.id === 'NamedTuple'), typed = x.bases.some(b => b.id === 'TypedDict'); if (typed) { put(x.id, new Builtin(x.id, (...a) => { const kw = kwOf(a); return a[0] || toDict([...kw.m]); }), s); return null; } if (named) { const fields = sc.types.map(t => t.n); const nt = tupleType(x.id, fields, sc.v); put(x.id, nt, s); return null; }
      if (mro(c).some(b => b.enum) && !c.enum) { c.members = [...sc.v].filter(([k, v]) => !/^_/.test(k) && !(v instanceof Fn) && !(v && (v.prop || v.stat || v.klass))).map(([k, v], i) => { const o = new Obj(c); o.a.set('name', k); o.a.set('value', v && v.auto ? BigInt(i + 1) : v); c.d.set(k, o); return o; }); c.plain = x.bases.some(b => /^(?:str|int|IntEnum|StrEnum)$/.test(b.id || '')); }
      [...x.deco].reverse().forEach(d => { const f = ev(d, s); if (f && f.data) { const f0 = mro(c).slice(1).flatMap(b => b.fields || []); c.fields = [...f0.filter(q => !sc.types.some(t => t.n === q.n)), ...sc.types.map(t => { const v = sc.v.get(t.n); return v && v.isField ? { n: t.n, make: v.make, def: v.def } : { n: t.n, def: sc.v.has(t.n) ? v : undefined }; })]; c.frozen = !!f.frozen; if (f.order) c.d.set('__lt__', new Builtin('__lt__', (a, b) => less(new Tuple(c.fields.map(q => a.a.get(q.n))), new Tuple(c.fields.map(q => b.a.get(q.n)))))); } else c = call(f, [c]); }); put(x.id, c, s); return null;
    };

    /* methods */
    const text = (v, f) => { if (typeof v !== 'string') fail('TypeError', `${f} must be str, not ${TYPE(v)}`); return v; }; const strip = (s, c, w) => { const set = c === undefined || c === null ? null : new Set(chars(c)); const l = chars(s); let a = 0, b = l.length; const no = x => (set ? set.has(x) : /\s/.test(x)); if (w !== 'r') while (a < b && no(l[a])) a++; if (w !== 'l') while (b > a && no(l[b - 1])) b--; return l.slice(a, b).join(''); };
    const splitText = (s, sep, max = -1n) => { const n = Number(max); if (sep === undefined || sep === null) { const t = s.replace(/^\s+/, ''); if (!t) return []; if (n < 0) return t.replace(/\s+$/, '').split(/\s+/); const l = []; let r = t; while (l.length < n && /\s/.test(r)) { const m = /^(\S+)\s+([\s\S]*)$/.exec(r); if (!m) break; l.push(m[1]); r = m[2]; } if (r) l.push(r); return l; } if (!sep) fail('ValueError', 'empty separator'); const l = s.split(sep); return n < 0 || l.length <= n + 1 ? l : [...l.slice(0, n), l.slice(n).join(sep)]; };
    const args = (a, names) => { const kw = kwOf(a); return names.map((n, i) => (i < a.length ? a[i] : kw.get(n))); }; const spot = (s, x, a, r) => { const b = a.length ? index(a[0]) : 0; const i = r ? s.lastIndexOf(x) : s.indexOf(x, b < 0 ? Math.max(0, b + s.length) : b); return a.length > 1 && i >= 0 && i + x.length > index(a[1]) ? -1 : i; };
    const STR = {
      upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), casefold: s => s.toLowerCase(), title: s => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()), capitalize: s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(), swapcase: s => chars(s).map(c => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(''),
      strip: (s, c) => strip(s, c), lstrip: (s, c) => strip(s, c, 'l'), rstrip: (s, c) => strip(s, c, 'r'), split: (s, ...a) => splitText(s, ...args(a, ['sep', 'maxsplit'])), rsplit: (s, ...a) => { const [sep, max] = args(a, ['sep', 'maxsplit']); if (max === undefined || max < 0n) return splitText(s, sep); const l = splitText(s, sep), n = Number(max); return l.length <= n + 1 ? l : [l.slice(0, l.length - n).join(sep || ' '), ...l.slice(l.length - n)]; }, splitlines: s => { const l = s.split('\n'); if (!l[l.length - 1]) l.pop(); return l; },
      join: (s, l) => { const x = list(l, 'can only join an iterable'); x.forEach((v, i) => { if (typeof v !== 'string') fail('TypeError', `sequence item ${i}: expected str instance, ${TYPE(v)} found`); }); return x.join(s); }, replace: (s, a, b, n) => { text(a, 'replace() argument 1'); text(b, 'replace() argument 2'); if (n === undefined || n instanceof Kw || n < 0n) return s.split(a).join(b); let r = s, i = 0; for (let k = 0; k < Number(n); k++) { const j = r.indexOf(a, i); if (j < 0) break; r = r.slice(0, j) + b + r.slice(j + a.length); i = j + b.length; } return r; },
      startsWith: null, startswith: (s, x) => (x instanceof Tuple ? x.items : [x]).some(y => s.startsWith(text(y, 'startswith first arg'))), endswith: (s, x) => (x instanceof Tuple ? x.items : [x]).some(y => s.endsWith(text(y, 'endswith first arg'))), find: (s, x, ...a) => BigInt(spot(s, x, a)), rfind: (s, x, ...a) => BigInt(spot(s, x, a, true)), index: (s, x, ...a) => { const i = spot(s, x, a); if (i < 0) fail('ValueError', 'substring not found'); return BigInt(i); }, count: (s, x) => BigInt(x ? s.split(x).length - 1 : chars(s).length + 1),
      isdigit: s => /^\p{Nd}+$/u.test(s), isnumeric: s => /^\p{N}+$/u.test(s), isdecimal: s => /^\p{Nd}+$/u.test(s), isalpha: s => /^\p{L}+$/u.test(s), isalnum: s => /^[\p{L}\p{N}]+$/u.test(s), isspace: s => /^\s+$/.test(s), isupper: s => /\p{L}/u.test(s) && s === s.toUpperCase(), islower: s => /\p{L}/u.test(s) && s === s.toLowerCase(), istitle: s => /\p{L}/u.test(s) && s === STR.title(s), isidentifier: s => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(s),
      center: (s, w, c = ' ') => { const n = Number(w) - chars(s).length; if (n <= 0) return s; const l = Math.floor(n / 2) + (n % 2 && Number(w) % 2 ? 1 : 0); return c.repeat(l) + s + c.repeat(n - l); }, ljust: (s, w, c = ' ') => s + c.repeat(Math.max(0, Number(w) - chars(s).length)), rjust: (s, w, c = ' ') => c.repeat(Math.max(0, Number(w) - chars(s).length)) + s, zfill: (s, w) => { const n = Math.max(0, Number(w) - s.length); return /^[-+]/.test(s) ? s[0] + '0'.repeat(n) + s.slice(1) : '0'.repeat(n) + s; },
      partition: (s, x) => { const i = s.indexOf(x); return new Tuple(i < 0 ? [s, '', ''] : [s.slice(0, i), x, s.slice(i + x.length)]); }, rpartition: (s, x) => { const i = s.lastIndexOf(x); return new Tuple(i < 0 ? ['', '', s] : [s.slice(0, i), x, s.slice(i + x.length)]); }, removeprefix: (s, x) => (s.startsWith(x) ? s.slice(x.length) : s), removesuffix: (s, x) => (x && s.endsWith(x) ? s.slice(0, -x.length) : s),
      format: (s, ...a) => { const kw = kwOf(a); let n = 0; return s.replace(/\{\{|\}\}|\{([^{}:!]*)(?:!([rs]))?(?::([^{}]*))?\}/g, (x, id, c, spec) => { if (x === '{{') return '{'; if (x === '}}') return '}'; const m = /^(\w*)(.*)$/.exec(id); let v = m[1] === '' ? a[n++] : /^\d+$/.test(m[1]) ? a[+m[1]] : kw.has(m[1]) ? kw.get(m[1]) : fail('KeyError', m[1]); if (v === undefined) fail('IndexError', `Replacement index ${m[1] || n - 1} out of range for positional args tuple`); for (const y of m[2].matchAll(/\.(\w+)|\[(\w+)\]/g)) v = y[1] ? attr(v, y[1]) : at(v, /^\d+$/.test(y[2]) ? BigInt(y[2]) : y[2]); return format(c === 'r' ? repr(v) : v, spec || ''); }); },
      isascii: s => /^[\x00-\x7f]*$/.test(s), isprintable: s => !/[\p{C}\p{Z}]/u.test(s.replace(/ /g, '')), rindex: (s, x, ...a) => { const i = spot(s, x, a, true); if (i < 0) fail('ValueError', 'substring not found'); return BigInt(i); }, format_map: (s, d) => STR.format(s, new Kw(new Map([...d.m.values()]))),
      encode: () => { throw new Unknown('bytes'); }, maketrans: () => { throw new Unknown('maketrans'); }, translate: () => { throw new Unknown('translate'); }, expandtabs: s => s.replace(/\t/g, '        '),
    }; delete STR.startsWith;
    const order = (l, a) => { const kw = kwOf(a); const f = kw.get('key', null), rev = truthy(kw.get('reverse', false)); const x = l.map((v, i) => ({ v, k: f === null ? v : call(f, [v]), i })); x.sort((p, q) => { tick(); const r = less(p.k, q.k) ? -1 : less(q.k, p.k) ? 1 : 0; return (rev ? -r : r) || p.i - q.i; }); return x.map(y => y.v); };
    const pos = (l, v, what) => { const i = l.findIndex(x => equal(x, v)); if (i < 0) fail('ValueError', what); return i; };
    const LIST = {
      append: (l, v) => { l.push(v); return null; }, extend: (l, v) => { l.push(...list(v)); return null; }, insert: (l, i, v) => { l.splice(index(i), 0, v); return null; }, pop: (l, i = -1n) => { if (!l.length) fail('IndexError', 'pop from empty list'); let j = index(i); if (j < 0) j += l.length; if (j < 0 || j >= l.length) fail('IndexError', 'pop index out of range'); return l.splice(j, 1)[0]; }, remove: (l, v) => { l.splice(pos(l, v, 'list.remove(x): x not in list'), 1); return null; }, clear: l => { l.length = 0; return null; },
      index: (l, v, a) => { const from = a === undefined ? 0 : index(a); const i = l.slice(from).findIndex(x => equal(x, v)); if (i < 0) fail('ValueError', `${repr(v)} is not in list`); return BigInt(i + from); }, count: (l, v) => BigInt(l.filter(x => equal(x, v)).length), sort: (l, ...a) => { const r = order(l, a); l.splice(0, l.length, ...r); return null; }, reverse: l => { l.reverse(); return null; }, copy: l => [...l],
    };
    const TUPLE = { count: (t, v) => LIST.count(t.items, v), index: (t, v) => BigInt(pos(t.items, v, 'tuple.index(x): x not in tuple')) };
    const same = (d, l) => { const n = new Dict(); n.kind = d.kind; n.make = d.make; l.forEach(([k, v]) => dset(n, k, v)); return n; };
    const DICT = {
      get: (d, k, v) => { const x = dget(d, k); return x !== undefined ? x : d.kind === 'environ' ? setting(k, v) : v === undefined ? null : v; }, keys: d => view(d, 'dict_keys', x => x[0]), values: d => view(d, 'dict_values', x => x[1]), items: d => view(d, 'dict_items', x => new Tuple([x[0], x[1]])), pop: (d, k, v) => { const q = key(k), x = d.m.get(q); if (!x) return v === undefined ? fail('KeyError', k) : v; d.m.delete(q); return x[1]; }, popitem: d => { const l = [...d.m]; if (!l.length) fail('KeyError', 'popitem(): dictionary is empty'); const [q, x] = l[l.length - 1]; d.m.delete(q); return new Tuple(x); }, setdefault: (d, k, v = null) => { const x = dget(d, k); if (x !== undefined) return x; dset(d, k, v); return v; },
      update: (d, ...a) => { const kw = kwOf(a); if (a.length) { const plus = d.kind === 'Counter'; if (a[0] instanceof Dict) [...a[0].m.values()].forEach(([k, v]) => dset(d, k, plus ? op2('+', at(d, k), v) : v)); else if (plus) list(a[0]).forEach(k => dset(d, k, op2('+', at(d, k), 1n))); else list(a[0]).forEach(x => { const l = list(x); dset(d, l[0], l[1]); }); } [...kw.m].forEach(([k, v]) => dset(d, k, v)); return null; }, clear: d => { d.m.clear(); return null; }, copy: d => same(d, [...d.m.values()]), move_to_end: (d, k) => { const q = key(k), x = d.m.get(q); if (!x) fail('KeyError', k); d.m.delete(q); d.m.set(q, x); return null; },
      most_common: (d, n) => { const l = [...d.m.values()].map((x, i) => [...x, i]).sort((a, b) => (less(b[1], a[1]) ? -1 : less(a[1], b[1]) ? 1 : a[2] - b[2])).map(x => new Tuple([x[0], x[1]])); return n === undefined || n === null ? l : l.slice(0, Number(n)); }, elements: d => lazy([...d.m.values()].flatMap(([k, n]) => Array(Number(n)).fill(k))), total: d => [...d.m.values()].reduce((s, x) => op2('+', s, x[1]), 0n), subtract: (d, o) => { (o instanceof Dict ? [...o.m.values()] : list(o).map(k => [k, 1n])).forEach(([k, n]) => dset(d, k, op2('-', at(d, k), n))); return null; }, fromkeys: (d, l, v = null) => toDict(list(l).map(k => [k, v])),
    };
    // keys(), values() and items() show themselves in their own way when they are printed
    const view = (d, name, fn) => { const l = [...d.m.values()].map(fn); l.view = name; return l; }; const repr0 = repr; const showView = v => (Array.isArray(v) && v.view ? `${v.view}(${repr0([...v])})` : null);
    const other = (o, l) => l.flatMap(x => list(x)); const SET = { add: (s, v) => { const q = key(v); if (!s.m.has(q)) s.m.set(q, v); return null; }, remove: (s, v) => { if (!s.m.delete(key(v))) fail('KeyError', v); return null; }, discard: (s, v) => { s.m.delete(key(v)); return null; }, pop: s => { const l = [...s.m]; if (!l.length) fail('KeyError', 'pop from an empty set'); if (l.length > 1) notes.add('set'); s.m.delete(l[0][0]); return l[0][1]; }, clear: s => { s.m.clear(); return null; }, copy: s => toSet([...s.m.values()]), update: (s, ...a) => { other(s, a).forEach(v => SET.add(s, v)); return null; }, union: (s, ...a) => toSet([...s.m.values(), ...other(s, a)]), intersection: (s, ...a) => a.reduce((x, y) => op2('&', x, toSet(list(y))), s), difference: (s, ...a) => a.reduce((x, y) => op2('-', x, toSet(list(y))), s), symmetric_difference: (s, a) => op2('^', s, toSet(list(a))), issubset: (s, a) => { const t = toSet(list(a)); return [...s.m.keys()].every(k => t.m.has(k)); }, issuperset: (s, a) => list(a).every(v => s.m.has(key(v))), isdisjoint: (s, a) => !list(a).some(v => s.m.has(key(v))), difference_update: (s, ...a) => { other(s, a).forEach(v => s.m.delete(key(v))); return null; }, intersection_update: (s, ...a) => { const t = SET.intersection(s, ...a); [...s.m.keys()].forEach(k => { if (!t.m.has(k)) s.m.delete(k); }); return null; }, symmetric_difference_update: (s, a) => { const t = SET.symmetric_difference(s, a); s.m.clear(); t.m.forEach((v, k) => s.m.set(k, v)); return null; } };
    const FLOAT = { is_integer: x => Number.isInteger(x) }, INT = { bit_length: x => BigInt(big(x).toString(2).replace('-', '').length), is_integer: () => true, bit_count: x => BigInt([...big(x).toString(2)].filter(c => c === '1').length) }; const ITER = { __next__: o => step(o), send: () => { throw new Unknown('send'); }, close: () => null }; const step = (o, ...d) => { const n = o.it(); if (!n.done) return n.value; return d.length ? d[0] : fail('StopIteration'); };
    const DEQUE = { append: (q, v) => { q.items.push(v); if (q.max && q.items.length > q.max) q.items.shift(); return null; }, appendleft: (q, v) => { q.items.unshift(v); if (q.max && q.items.length > q.max) q.items.pop(); return null; }, pop: q => (q.items.length ? q.items.pop() : fail('IndexError', 'pop from an empty deque')), popleft: q => (q.items.length ? q.items.shift() : fail('IndexError', 'pop from an empty deque')), extend: (q, l) => { list(l).forEach(v => DEQUE.append(q, v)); return null; }, clear: q => { q.items.length = 0; return null; }, rotate: (q, n = 1n) => { const k = q.items.length; if (k) { const r = ((Number(n) % k) + k) % k; q.items.unshift(...q.items.splice(k - r, r)); } return null; }, reverse: q => { q.items.reverse(); return null; }, count: (q, v) => LIST.count(q.items, v), copy: q => new Deque([...q.items], q.max), extendleft: (q, l) => { list(l).forEach(v => DEQUE.appendleft(q, v)); return null; }, index: (q, v) => BigInt(pos(q.items, v, `${repr(v)} is not in deque`)), insert: (q, i, v) => LIST.insert(q.items, i, v), remove: (q, v) => { q.items.splice(pos(q.items, v, 'deque.remove(x): x not in deque'), 1); return null; } };

    /* built-in functions */
    const B = new Map(); const def = (n, f, type, st) => { const b = new Builtin(n, f, type); if (st) b.st = st; B.set(n, b); return b; }; Object.values(E).forEach(c => B.set(c.name, c)); B.set('object', object); B.set('__name__', opt.asModule ? 'main' : '__main__'); B.set('NotImplemented', null);
    const toInt = (v, base) => { if (typeof v === 'string') { const s = v.trim().replace(/_/g, ''); const b = base === undefined ? 10 : Number(base); if (b === 10 ? !/^[-+]?\d+$/.test(s) : !/^[-+]?(?:0[xXbBoO])?[\da-zA-Z]+$/.test(s) || Number.isNaN(parseInt(s.replace(/0[xXbBoO]/, ''), b))) fail('ValueError', `invalid literal for int() with base ${b}: ${repr(v)}`); return b === 10 ? BigInt(s.replace(/^\+/, '')) : BigInt(parseInt(s.replace(/0[xXbBoO]/, ''), b)); } if (typeof v === 'number') { if (Number.isNaN(v)) fail('ValueError', 'cannot convert float NaN to integer'); if (!Number.isFinite(v)) fail('OverflowError', 'cannot convert float infinity to integer'); return BigInt(Math.trunc(v)); } if (int(v)) return big(v); if (v instanceof Obj && find(v.cls, '__int__')) return call(new Bound(v, find(v.cls, '__int__')), []); return fail('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${TYPE(v)}'`); };
    const toFloat = v => { if (typeof v === 'string') { const s = v.trim().replace(/_/g, ''); if (/^[-+]?(?:inf|infinity)$/i.test(s)) return /^-/.test(s) ? -Infinity : Infinity; if (/^[-+]?nan$/i.test(s)) return NaN; if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)) fail('ValueError', `could not convert string to float: ${repr(v)}`); return parseFloat(s); } if (typeof v === 'number') return v; if (int(v)) return Number(big(v)); return fail('TypeError', `float() argument must be a string or a real number, not '${TYPE(v)}'`); };
    const best = (name, sign) => (...a) => { const kw = kwOf(a); const l = a.length === 1 ? list(a[0]) : a; if (!l.length) { if (kw.has('default')) return kw.get('default'); fail('ValueError', `${name}() iterable argument is empty`); } const f = kw.get('key', null); const k = v => (f === null ? v : call(f, [v])); let b = l[0], kb = k(b); l.slice(1).forEach(v => { tick(); const kv = k(v); if (sign > 0 ? less(kb, kv, '>') : less(kv, kb)) { b = v; kb = kv; } }); return b; };
    const rounded = (v, n) => { if (v instanceof Obj) throw new Unknown('round'); if (!num(v)) fail('TypeError', `type ${TYPE(v)} doesn't define __round__ method`); if (n === undefined || n === null) return typeof v === 'number' ? (Number.isFinite(v) ? BigInt(fixed(v, 0)) : fail('ValueError', 'cannot convert float NaN to integer')) : big(v); const d = index(n); if (typeof v !== 'number') { if (d >= 0) return big(v); const p = 10n ** BigInt(-d), x = big(v); let q = x / p, r = x % p; if (r < 0n) { q -= 1n; r += p; } if (r * 2n > p || (r * 2n === p && q % 2n)) q += 1n; return q * p; } if (d < 0) { const p = 10 ** -d; return Math.round(v / p) * p; } return Number(fixed(v, d)); };
    def('print', (...a) => { const kw = kwOf(a); const sep = kw.get('sep', null), end = kw.get('end', null), to = kw.get('file', null), t = a.map(x => showView(x) || str(x)).join(sep === null ? ' ' : sep) + (end === null ? '\n' : end); if (to === null) print(t); else call(attr(to, 'write'), [t]); return null; }); def('len', v => BigInt(len(v)));
    def('range', (...a) => { a.forEach(index); const [x, y, s] = a.length === 1 ? [0n, big(a[0]), 1n] : [big(a[0]), big(a[1]), a.length > 2 ? big(a[2]) : 1n]; if (!s) fail('ValueError', 'range() arg 3 must not be zero'); return new Range(x, y, s); }, true); def('int', (v = 0n, b) => toInt(v, b instanceof Kw ? b.get('base') : b), true); def('float', (v = 0) => toFloat(v), true, {}); def('str', (v = '') => showView(v) || str(v), true, STR && { join: STR.join, upper: STR.upper, lower: STR.lower, strip: STR.strip, title: STR.title, capitalize: STR.capitalize }); def('bool', (v = false) => truthy(v), true); def('list', v => (v === undefined ? [] : [...list(v)]), true); def('tuple', v => new Tuple(v === undefined ? [] : [...list(v)]), true); def('set', v => toSet(v === undefined ? [] : list(v)), true); def('frozenset', v => toSet(v === undefined ? [] : list(v), true), true); def('dict', (...a) => { const kw = kwOf(a); const d = new Dict(); if (a.length) DICT.update(d, a[0]); [...kw.m].forEach(([k, v]) => dset(d, k, v)); return d; }, true, { fromkeys: (l, v = null) => toDict(list(l).map(k => [k, v])) });
    // the order in which these functions see the entries of a set does not matter
    const calm = f => (...a) => { const had = notes.has('set'), r = f(...a); if (!had) notes.delete('set'); return r; };
    def('sum', (...a) => { const kw = kwOf(a); let s = a.length > 1 ? a[1] : kw.get('start', 0n); if (typeof s === 'string') fail('TypeError', "sum() can't sum strings [use ''.join(seq) instead]"); const l = list(a[0]); if (l.length && l.every(num) && num(s) && l.some(x => typeof x === 'number')) { let t = Number(typeof s === 'number' ? s : big(s)), c = 0; l.forEach(v => { const x = Number(typeof v === 'number' ? v : big(v)); const n = t + x; c += Math.abs(t) >= Math.abs(x) ? t - n + x : x - n + t; t = n; }); return t + c; } l.forEach(v => { tick(); s = op2('+', s, v); }); return s; }); def('min', calm(best('min', -1))); def('max', calm(best('max', 1))); def('sorted', calm((v, ...a) => order(list(v), a))); def('reversed', v => lazy([...list(v)].reverse(), 'reversed')); def('enumerate', (v, ...a) => { const n = args(a, ['start'])[0] ?? 0n; const it = iter(v); let i = big(n); return new Iter(() => { const x = it.it(); return x.done ? x : { value: new Tuple([i++, x.value]) }; }, 'enumerate'); }, true);
    def('zip', (...a) => { const kw = kwOf(a); if (kw.has('strict')) { const l = a.map(x => list(x).length); if (new Set(l).size > 1) fail('ValueError', `zip() argument 2 is ${l[1] < l[0] ? 'shorter' : 'longer'} than argument 1`); } const it = a.map(x => iter(x)); return new Iter(() => { const l = []; if (!it.length) return { done: true }; for (const x of it) { const n = x.it(); if (n.done) return n; l.push(n.value); } return { value: new Tuple(l) }; }, 'zip'); }, true); def('map', (f, ...a) => { const it = a.map(x => iter(x)); return new Iter(() => { const l = []; for (const x of it) { const n = x.it(); if (n.done) return n; l.push(n.value); } return { value: call(f, l) }; }, 'map'); }, true); def('filter', (f, v) => { const it = iter(v); return new Iter(() => { for (;;) { tick(); const n = it.it(); if (n.done) return n; if (truthy(f === null ? n.value : call(f, [n.value]))) return n; } }, 'filter'); }, true);
    def('any', v => { const it = iter(v); for (;;) { tick(); const n = it.it(); if (n.done) return false; if (truthy(n.value)) return true; } }); def('all', v => { const it = iter(v); for (;;) { tick(); const n = it.it(); if (n.done) return true; if (!truthy(n.value)) return false; } }); def('abs', v => (typeof v === 'number' ? Math.abs(v) : int(v) ? (big(v) < 0n ? -big(v) : big(v)) : v instanceof Obj && find(v.cls, '__abs__') ? call(new Bound(v, find(v.cls, '__abs__')), []) : fail('TypeError', `bad operand type for abs(): '${TYPE(v)}'`))); def('round', (...a) => rounded(...args(a, ['number', 'ndigits']))); def('divmod', (a, b) => new Tuple([op2('//', a, b), op2('%', a, b)])); def('pow', (a, b, c) => (c === undefined ? op2('**', a, b) : op2('%', op2('**', a, b), c)));
    def('ord', c => BigInt(c.codePointAt(0))); def('chr', n => String.fromCodePoint(index(n))); def('hex', n => `0x${big(n).toString(16)}`); def('bin', n => `0b${big(n).toString(2)}`); def('oct', n => `0o${big(n).toString(8)}`); def('repr', v => showView(v) || repr(v)); def('ascii', v => repr(v)); def('format', (v, s = '') => format(v, s)); def('callable', v => v instanceof Fn || v instanceof Builtin || v instanceof Bound || v instanceof Cls); def('id', () => { throw new Unknown('id'); }); def('hash', () => { throw new Unknown('hash'); }); def('iter', v => (v instanceof Obj && find(v.cls, '__iter__') ? iter(call(new Bound(v, find(v.cls, '__iter__')), []) === v ? nexts(v) : call(new Bound(v, find(v.cls, '__iter__')), [])) : iter(v, `${TYPE(v)}_iterator`))); def('next', (o, ...d) => (o instanceof Iter ? step(o, ...d) : o instanceof Obj && find(o.cls, '__next__') ? call(new Bound(o, find(o.cls, '__next__')), []) : fail('TypeError', `'${TYPE(o)}' object is not an iterator`)));
    def('type', v => (v instanceof Obj ? v.cls : v instanceof Cls ? B.get('type') : B.get(TYPE(v)) || new Builtin(TYPE(v), () => null, true)), true); const isA = (v, t) => (t instanceof Tuple ? t.items.some(x => isA(v, x)) : t instanceof Cls ? v instanceof Obj && isSub(v.cls, t) || t === object : t instanceof Builtin ? TYPE(v) === t.name || (t.name === 'int' && typeof v === 'boolean') || (t.name === 'dict' && v instanceof Dict) || (t.name === 'tuple' && v instanceof Tuple) || (/^(?:Iterable|Sequence)$/.test(t.name) && (Array.isArray(v) || typeof v === 'string' || v instanceof Tuple)) : fail('TypeError', 'isinstance() arg 2 must be a type, a tuple of types, or a union')); def('isinstance', isA); def('issubclass', (c, t) => (t instanceof Tuple ? t.items : [t]).some(x => (c instanceof Cls && x instanceof Cls ? isSub(c, x) : c === x)));
    def('getattr', (o, n, ...d) => { try { return attr(o, n); } catch (e) { if (d.length && e instanceof Raised && isSub(e.obj.cls, E.AttributeError)) return d[0]; throw e; } }); def('hasattr', (o, n) => { try { attr(o, n); return true; } catch (e) { if (e instanceof Raised) return false; throw e; } }); def('setattr', (o, n, v) => { setAttr(o, n, v); return null; }); def('vars', o => attr(o, '__dict__')); def('dir', () => { throw new Unknown('dir'); }); def('input', (t = '') => { if (!inputs.length) { const e = new Unknown('input'); e.ask = str(t); throw e; } const v = inputs.shift(); print(`${str(t)}${opt.echo ? `${v}\n` : ''}`); return v; }); def('open', (n, ...a) => { const kw = kwOf(a), mode = a.length ? a[0] : kw.get('mode', 'r'); if (/b/.test(mode)) throw new Unknown('bytes'); return call(files().d.get('TextIOWrapper'), [str(n), mode, kw.has('newline') && kw.get('newline') === '']); }); def('exit', () => { throw new Unknown('exit'); });
    def('property', f => { const p = { prop: true, get: f, setter: null }; p.setter = new Builtin('setter', g => ({ ...p, set: g })); return p; }); def('staticmethod', f => ({ stat: true, fn: f })); def('classmethod', f => ({ klass: true, fn: f })); def('slice', (...a) => new Slice(...(a.length === 1 ? [null, a[0], null] : a)));

    /* modules */
    const mod = (name, o) => new Mod(name, new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' && !(v instanceof Cls) ? new Builtin(k, v) : v]))); const fl = v => toFloat(v); const back = x => BigInt(x); const facto = n => { let r = 1n; const k = index(n); if (k < 0) fail('ValueError', 'factorial() not defined for negative values'); if (k > 500) throw new Unknown('large number'); for (let i = 2n; i <= BigInt(k); i++) r *= i; return r; }; const gcd = (a, b) => { let x = big(a) < 0n ? -big(a) : big(a), y = big(b) < 0n ? -big(b) : big(b); while (y) [x, y] = [y, x % y]; return x; };
    const tupleType = (name, fields, defs) => { const t = { name, fields }; const f = new Builtin(name, (...a) => { const kw = kwOf(a); const l = fields.map((n, i) => (i < a.length ? a[i] : kw.has(n) ? kw.get(n) : defs && defs.has(n) ? defs.get(n) : fail('TypeError', `${name}.__new__() missing 1 required positional argument: '${n}'`))); if (a.length > fields.length) fail('TypeError', `${name}.__new__() takes ${fields.length + 1} positional arguments but ${a.length + 1} were given`); const x = new Tuple(l); x.type = t; return x; }, true); f.tuple = true; return f; };
    const combos = (l, k) => (k === 0 ? [[]] : l.flatMap((x, i) => combos(l.slice(i + 1), k - 1).map(r => [x, ...r]))); const perms = (l, k) => (k === 0 ? [[]] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)], k - 1).map(r => [x, ...r])));
    const toJson = (v, ind, asc, lvl = 0, sort = false) => { if (v === null) return 'null'; if (typeof v === 'boolean') return String(v); if (typeof v === 'bigint') return String(v); if (typeof v === 'number') return flo(v); if (typeof v === 'string') { const s = JSON.stringify(v); return asc ? s.replace(/[\u0080-\uffff]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) : s; } const nl = ind === null ? '' : `\n${' '.repeat(ind * (lvl + 1))}`, end = ind === null ? '' : `\n${' '.repeat(ind * lvl)}`, sep = ind === null ? ', ' : ','; if (Array.isArray(v) || (v instanceof Tuple)) { const l = list(v); return l.length ? `[${l.map(x => nl + toJson(x, ind, asc, lvl + 1, sort)).join(sep)}${end}]` : '[]'; } if (v instanceof Dict) { const l = [...v.m.values()]; if (sort) l.sort((a, b) => (less(a[0], b[0]) ? -1 : 1)); return l.length ? `{${l.map(([k, x]) => `${nl}${JSON.stringify(typeof k === 'string' ? k : toJson(k, null, asc))}: ${toJson(x, ind, asc, lvl + 1, sort)}`).join(sep)}${end}}` : '{}'; } return fail('TypeError', `Object of type ${TYPE(v)} is not JSON serializable`); };
    const JsonError = new Cls('JSONDecodeError', [E.ValueError]); JsonError.err = true; const fromJson = s => { let i = 0; const ws = () => { while (/\s/.test(s[i] || '')) i++; }; const bad = m => { const l = s.slice(0, i).split('\n'); return fail(JsonError, `${m}: line ${l.length} column ${l[l.length - 1].length + 1} (char ${i})`); }; const val = () => { ws(); const c = s[i]; if (c === '{') { const d = new Dict(); i++; ws(); if (s[i] === '}') { i++; return d; } for (;;) { ws(); if (s[i] !== '"') bad('Expecting property name enclosed in double quotes'); const k = val(); ws(); if (s[i] !== ':') bad("Expecting ':' delimiter"); i++; dset(d, k, val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return d; } bad("Expecting ',' delimiter"); } } if (c === '[') { const l = []; i++; ws(); if (s[i] === ']') { i++; return l; } for (;;) { l.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return l; } bad("Expecting ',' delimiter"); } } const m = /^(?:"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|true|false|null)/.exec(s.slice(i)); if (!m) return bad('Expecting value'); i += m[0].length; return /^"/.test(m[0]) ? JSON.parse(m[0]) : m[0] === 'true' ? true : m[0] === 'false' ? false : m[0] === 'null' ? null : /^-?\d+$/.test(m[0]) ? BigInt(m[0]) : parseFloat(m[0]); }; const v = val(); ws(); if (i < s.length) bad('Extra data'); return v; };
    const rx = (p, flags) => { if (p && p.re) return p.re; try { return new RegExp(p.replace(/\(\?P<(\w+)>/g, '(?<$1>').replace(/\(\?P=(\w+)\)/g, '\\k<$1>').replace(/\\Z/g, '$').replace(/\\A/g, '^'), `gu${flags || ''}`); } catch (e) { throw new Unknown('pattern'); } }; const found = m => { if (!m) return null; const o = new Obj(MATCH); o.m = m; return o; }; const MATCH = new Cls('re.Match', [object]); MATCH.lib = true; const G1 = (m, i) => { const v = typeof i === 'string' ? (m.groups || {})[i] : m[Number(i)]; return v === undefined ? null : v; }; [['group', (o, ...a) => (a.length < 2 ? G1(o.m, a[0] ?? 0n) : new Tuple(a.map(i => G1(o.m, i))))], ['groups', o => new Tuple([...o.m].slice(1).map(x => (x === undefined ? null : x)))], ['groupdict', o => toDict(Object.entries(o.m.groups || {}).map(([k, v]) => [k, v === undefined ? null : v]))], ['start', o => back(o.m.index)], ['end', o => back(o.m.index + o.m[0].length)], ['span', o => new Tuple([back(o.m.index), back(o.m.index + o.m[0].length)])], ['__getitem__', (o, i) => G1(o.m, i)]].forEach(([n, f]) => MATCH.d.set(n, new Builtin(n, f)));
    const reFlags = f => (int(f) ? (big(f) & 2n ? 'i' : '') + (big(f) & 8n ? 'm' : '') + (big(f) & 16n ? 's' : '') : ''); const RE = { findall: (p, s, f) => [...s.matchAll(rx(p, reFlags(f)))].map(m => (m.length > 2 ? new Tuple([...m].slice(1).map(x => x || '')) : m.length === 2 ? m[1] || '' : m[0])), finditer: (p, s, f) => lazy([...s.matchAll(rx(p, reFlags(f)))].map(found)), search: (p, s, f) => { const r = rx(p, reFlags(f)); r.lastIndex = 0; return found(r.exec(s)); }, match: (p, s, f) => { const r = rx(p, reFlags(f)); r.lastIndex = 0; const m = r.exec(s); return m && m.index === 0 ? found(m) : null; }, fullmatch: (p, s, f) => { const r = rx(p, reFlags(f)); r.lastIndex = 0; const m = new RegExp(`^(?:${r.source})$`, r.flags.replace('g', '')).exec(s); return found(m); }, sub: (p, by, s, ...a) => { const [n] = args(a, ['count']); let k = 0; const r = rx(p); return s.replace(r, (...m) => { const g = typeof m[m.length - 1] === 'object' ? m.pop() : undefined; const at1 = m[m.length - 2]; const c = m.slice(0, -2); if (n && ++k > Number(n)) return c[0]; if (typeof by !== 'string') { const q = [...c]; q.index = at1; q.groups = g; return str(call(by, [found(q)])); } return by.replace(/\\g<(\w+)>|\\(\d)/g, (x, y, z) => { const v = y !== undefined ? (/^\d+$/.test(y) ? c[+y] : g[y]) : c[+z]; return v === undefined ? '' : v; }).replace(/\\n/g, '\n'); }); }, split: (p, s) => s.split(new RegExp(rx(p).source, 'u')).map(x => (x === undefined ? null : x)), escape: s => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') };
    const some = v => (v instanceof Fn ? v : null); const mean = l => { const x = list(l); if (!x.length) fail('ValueError', 'mean requires at least one data point'); const s = B.get('sum').run(x); const r = op2('/', s, back(x.length)); return typeof s !== 'number' && Number.isInteger(r) ? back(r) : r; }; const middle = l => { const x = order(list(l), []); const n = x.length; return n % 2 ? x[(n - 1) / 2] : op2('/', op2('+', x[n / 2 - 1], x[n / 2]), 2n); }; const spread = (l, less1) => { const x = list(l).map(fl); const m = x.reduce((a, b) => a + b, 0) / x.length; return x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - less1); };
    // random numbers of a small generator with a fixed start, so the same question gets the same answer
    const chance = () => {
      let z = 4711 + code.length; const next = () => { z = (z + 0x6d2b79f5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const dice = () => { notes.add('random'); return next(); };
      const between = (a, b) => { if (b < a) fail('ValueError', `empty range in randrange(${a}, ${b + 1n})`); return a + BigInt(Math.floor(dice() * Number(b - a + 1n))); }; const one = l => { if (!l.length) fail('IndexError', 'Cannot choose from an empty sequence'); return l[Math.floor(dice() * l.length)]; }; const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
      return { random: () => dice(), randint: (a, b) => between(big(a), big(b)), randrange: (a, b) => (b === undefined ? between(0n, big(a) - 1n) : between(big(a), big(b) - 1n)), uniform: (a, b) => fl(a) + (fl(b) - fl(a)) * dice(), choice: l => one([...list(l)]), choices: (l, ...a) => { const kw = kwOf(a); if (kw.has('weights') || a.length) throw new Unknown('random.choices'); const x = [...list(l)]; return Array.from({ length: Number(kw.get('k', 1n)) }, () => one(x)); }, shuffle: l => { mix(l); return null; }, sample: (l, ...a) => { const [k] = args(a, ['k']); const x = [...list(l)]; if (Number(k) > x.length) fail('ValueError', 'Sample larger than population or is negative'); return mix(x).slice(0, Number(k)); }, seed: (n = 0n) => { z = int(n) ? Number(big(n) % 1000000007n) : 7; notes.add('random'); return null; } };
    };
    const fromPy = (name, text, more) => { const s = scope(null, null), l0 = line; Object.entries(more).forEach(([k, f]) => s.v.set(k, new Builtin(k, f))); lib = true; exec(parse(text).all(), s); lib = false; line = l0; return new Mod(name, s.v); };
    // a file that the program wants to read must be in opt.files; without opt.files (or with opt.guess) the chat does not know its text
    const missing = n => { if (opt.files && !opt.guess) fail('FileNotFoundError', 2n, `No such file or directory: ${repr(n)}`); const e = new Unknown('file'); e.file = n; throw e; };
    const DISK = { _read: n => (disk.has(n) ? disk.get(n) : missing(n)), _write: (n, t) => { disk.set(n, t); written.add(n); return null; }, _made: n => disk.has(n), _has: n => { if (!disk.has(n) && !opt.files) missing(n); return disk.has(n); } };
    let filesModule = null; const files = () => { if (!filesModule) { filesModule = fromPy('_files', FILES, DISK); const d = filesModule.d; d.get('TextIOWrapper').shown = '_io.TextIOWrapper'; d.get('UnsupportedOperation').err = true; d.get('UnsupportedOperation').shown = 'io.UnsupportedOperation'; d.get('Path').shown = 'PosixPath'; d.get('StringIO').shown = '_io.StringIO'; d.get('_Reader').shown = '_csv.reader'; d.get('_Writer').shown = '_csv.writer'; } return filesModule; }; const part = (name, ...names) => new Mod(name, new Map(names.map(n => [n, files().d.get(n)])));
    const quit = (...a) => { throw new Raised(error('SystemExit', ...a), line); }; def('exit', quit); def('quit', quit);
    // variables of the system are not known here: only a default value of the program can be used
    const setting = (n, d) => { const e = opt.env || {}; if (n in e) return e[n]; if (d === undefined && !opt.env) { const x = new Unknown('env'); x.env = n; throw x; } notes.add('env'); return d === undefined ? null : d; };
    const osPath = () => mod('posixpath', { join: (...a) => a.map(str).reduce((x, y) => (y.startsWith('/') || !x ? y : `${x.replace(/\/$/, '')}/${y}`)), basename: p => str(p).split('/').pop(), dirname: p => str(p).split('/').slice(0, -1).join('/'), splitext: p => { const m = /^(.*[^/])(\.[^./]*)$/.exec(str(p)); return new Tuple(m ? [m[1], m[2]] : [str(p), '']); }, exists: n => DISK._has(str(n)), isfile: n => DISK._has(str(n)) });
    const stream = write => { const o = new Obj(new Cls('TextIOWrapper', [object])); o.a.set('write', new Builtin('write', t => { write(t); return BigInt(t.length); })); o.a.set('flush', new Builtin('flush', () => null)); return o; };
    const MODS = {
      csv: () => part('csv', 'reader', 'writer', 'DictReader', 'DictWriter'), io: () => part('io', 'StringIO', 'TextIOWrapper', 'UnsupportedOperation'), pathlib: () => part('pathlib', 'Path'), 'os.path': () => osPath(),
      os: () => { const m = mod('os', { getenv: (n, ...a) => setting(n, args(a, ['default'])[0]), makedirs: () => null, listdir: () => { throw new Unknown('file'); }, sep: '/', linesep: '\n' }); const e = new Dict(); e.kind = 'environ'; Object.entries(opt.env || {}).forEach(([k, v]) => dset(e, k, v)); m.d.set('environ', e); m.d.set('path', osPath()); return m; },
      sys: () => mod('sys', { argv: ['main.py', ...(opt.args || [])], stdout: stream(t => print(t)), stderr: stream(() => null), maxsize: 9223372036854775807n, setrecursionlimit: () => null, exit: quit }),
      math: () => mod('math', { isfinite: v => Number.isFinite(fl(v)), fmod: (a, b) => fl(a) % fl(b), copysign: (a, b) => Math.abs(fl(a)) * (fl(b) < 0 || Object.is(fl(b), -0) ? -1 : 1), sinh: v => Math.sinh(fl(v)), cosh: v => Math.cosh(fl(v)), tanh: v => Math.tanh(fl(v)), asin: v => Math.asin(fl(v)), acos: v => Math.acos(fl(v)), atan: v => Math.atan(fl(v)), pi: Math.PI, e: Math.E, inf: Infinity, nan: NaN, tau: 2 * Math.PI, sqrt: v => { const x = fl(v); if (x < 0) fail('ValueError', 'expected a nonnegative input, got ' + flo(x)); return Math.sqrt(x); }, floor: v => (typeof v === 'number' ? back(Math.floor(v)) : big(v)), ceil: v => (typeof v === 'number' ? back(Math.ceil(v)) : big(v)), trunc: v => toInt(v), pow: (a, b) => fl(a) ** fl(b), log: (v, b) => { if (fl(v) <= 0) fail('ValueError', 'expected a positive input'); return b === undefined ? Math.log(fl(v)) : Math.log(fl(v)) / Math.log(fl(b)); }, log10: v => Math.log10(fl(v)), log2: v => Math.log2(fl(v)), exp: v => Math.exp(fl(v)), sin: v => Math.sin(fl(v)), cos: v => Math.cos(fl(v)), tan: v => Math.tan(fl(v)), atan2: (a, b) => Math.atan2(fl(a), fl(b)), radians: v => (fl(v) * Math.PI) / 180, degrees: v => (fl(v) * 180) / Math.PI, fabs: v => Math.abs(fl(v)), hypot: (...a) => Math.hypot(...a.map(fl)), factorial: facto, gcd: (...a) => a.reduce(gcd, 0n), lcm: (a, b) => (big(a) * big(b)) / gcd(a, b), comb: (n, k) => (big(k) > big(n) ? 0n : facto(n) / (facto(k) * facto(big(n) - big(k)))), perm: (n, k) => facto(n) / facto(big(n) - big(k)), prod: l => list(l).reduce((a, b) => op2('*', a, b), 1n), isclose: (a, b, ...r) => { const kw = kwOf(r); const x = fl(a), y = fl(b); return Math.abs(x - y) <= Math.max(fl(kw.get('rel_tol', 1e-9)) * Math.max(Math.abs(x), Math.abs(y)), fl(kw.get('abs_tol', 0))); }, isqrt: n => back(Math.floor(Math.sqrt(Number(big(n))))), isnan: v => Number.isNaN(fl(v)), isinf: v => Math.abs(fl(v)) === Infinity, dist: (a, b) => Math.hypot(...list(a).map((x, i) => fl(x) - fl(list(b)[i]))) }),
      collections: () => { const m = mod('collections', { Counter: (...a) => { const d = new Dict(); d.kind = 'Counter'; const kw = kwOf(a); if (a.length) DICT.update(d, a[0]); [...kw.m].forEach(([k, v]) => dset(d, k, v)); return d; }, defaultdict: (f = null, ...a) => { const d = new Dict(); d.kind = 'defaultdict'; d.make = f; if (a.length) DICT.update(d, a[0]); return d; }, OrderedDict: (...a) => { const d = B.get('dict').run(...a); d.kind = 'OrderedDict'; return d; }, deque: (...a) => { const [l, max] = args(a, ['iterable', 'maxlen']); const q = new Deque([], max ? Number(max) : 0); if (l !== undefined && l !== null) DEQUE.extend(q, l); return q; }, namedtuple: (n, f) => tupleType(n, typeof f === 'string' ? f.split(/[\s,]+/).filter(Boolean) : list(f)) }); m.d.forEach(v => { v.type = true; }); return m; },
      functools: () => mod('functools', { cmp_to_key: f => { const c = new Cls('K', [object]); c.d.set('__lt__', new Builtin('__lt__', (a, b) => less(call(f, [a.a.get('obj'), b.a.get('obj')]), 0n))); return new Builtin('K', v => { const o = new Obj(c); o.a.set('obj', v); return o; }); }, reduce: (f, l, ...a) => { const x = [...list(l)]; if (!a.length && !x.length) fail('TypeError', 'reduce() of empty iterable with no initial value'); let r = a.length ? a[0] : x.shift(); x.forEach(v => { r = call(f, [r, v]); }); return r; }, wraps: f => new Builtin('wraps', g => { if (some(g) && f instanceof Fn) { g.name = f.name; g.doc = f.doc; } return g; }), lru_cache: (...a) => { if (a[0] instanceof Fn) return cached(a[0]); return new Builtin('lru_cache', cached); }, cache: f => cached(f), partial: (f, ...a) => { const kw = kwOf(a); return new Builtin('partial', (...b) => { const k2 = kwOf(b); return call(f, [...a, ...b], new Map([...kw.m, ...k2.m])); }); }, total_ordering: c => c, cached_property: f => ({ prop: true, get: f }) }),
      itertools: () => mod('itertools', { pairwise: l => { const x = [...list(l)]; return lazy(x.slice(1).map((v, i) => new Tuple([x[i], v]))); }, starmap: (f, l) => lazy(list(l).map(x => call(f, [...list(x)]))), takewhile: (f, l) => { const r = []; for (const v of list(l)) { if (!truthy(call(f, [v]))) break; r.push(v); } return lazy(r); }, dropwhile: (f, l) => { const x = [...list(l)]; while (x.length && truthy(call(f, [x[0]]))) x.shift(); return lazy(x); }, filterfalse: (f, l) => lazy([...list(l)].filter(v => !truthy(f === null ? v : call(f, [v])))), compress: (l, by) => { const b = [...list(by)]; return lazy([...list(l)].filter((v, i) => i < b.length && truthy(b[i]))); }, batched: (l, n) => { const x = [...list(l)], k = Number(n), r = []; for (let i = 0; i < x.length; i += k) r.push(new Tuple(x.slice(i, i + k))); return lazy(r); }, chain: (...a) => lazy(a.flatMap(x => list(x))), combinations: (l, k) => lazy(combos([...list(l)], Number(k)).map(x => new Tuple(x))), permutations: (l, k) => { const x = [...list(l)]; if (x.length > 7) throw new Unknown('long'); return lazy(perms(x, k === undefined ? x.length : Number(k)).map(y => new Tuple(y))); }, product: (...a) => { const kw = kwOf(a); let l = a.map(x => [...list(x)]); const r = Number(kw.get('repeat', 1n)); l = Array(r).fill(l).flat(); return lazy(l.reduce((x, y) => x.flatMap(p => y.map(q => [...p, q])), [[]]).map(x => new Tuple(x))); }, accumulate: (l, f) => { let s; return lazy(list(l).map((v, i) => { s = i ? (f ? call(f, [s, v]) : op2('+', s, v)) : v; return s; })); }, islice: (v, ...a) => { const it = iter(v); const [x, y] = a.length === 1 ? [0, Number(a[0])] : [Number(a[0]), a[1] === null ? Infinity : Number(a[1])]; let i = 0; return new Iter(() => { while (i < x) { it.it(); i++; } if (i >= y) return { done: true }; i++; return it.it(); }, 'islice'); }, count: (...a) => { let n = a[0] ?? 0n; const s = a[1] ?? 1n; return new Iter(() => { const v = n; n = op2('+', n, s); return { value: v }; }, 'count'); }, cycle: v => { const l = [...list(v)]; let i = 0; return new Iter(() => ({ value: l[i++ % l.length] }), 'cycle'); }, repeat: (v, n) => { let i = 0; return new Iter(() => (n !== undefined && i++ >= Number(n) ? { done: true } : { value: v }), 'repeat'); }, zip_longest: (...a) => { const f = kwOf(a).get('fillvalue', null); const l = a.map(x => list(x)); return lazy(Array.from({ length: Math.max(...l.map(x => x.length)) }, (x, i) => new Tuple(l.map(y => (i < y.length ? y[i] : f))))); }, groupby: (l, ...a) => { const f = args(a, ['key'])[0]; const r = []; list(l).forEach(v => { const k = f ? call(f, [v]) : v; const z = r[r.length - 1]; if (z && equal(z.items[0], k)) z.items[1].push(v); else r.push(new Tuple([k, [v]])); }); return lazy(r); } }),
      json: () => mod('json', { dumps: (v, ...a) => { const kw = kwOf(a); if (a.length) fail('TypeError', `dumps() takes 1 positional argument but ${a.length + 1} were given`); const i = kw.get('indent', null); return toJson(v, i === null ? null : Number(i), truthy(kw.get('ensure_ascii', true)), 0, truthy(kw.get('sort_keys', false))); }, loads: s => (typeof s === 'string' ? fromJson(s) : fail('TypeError', `the JSON object must be str, bytes or bytearray, not ${s instanceof Obj && s.cls.shown !== 'PosixPath' ? s.cls.name : TYPE(s)}`)), load: f => fromJson(call(attr(f, 'read'), [])), dump: (v, f, ...a) => { if (f === undefined || f instanceof Kw) fail('TypeError', "dump() missing 1 required positional argument: 'fp'"); const t = call(module('json').d.get('dumps'), [v, ...a]); call(attr(f, 'write'), [t]); return null; }, JSONDecodeError: JsonError }), re: () => mod('re', { ...RE, compile: (p, f) => { const o = new Obj(new Cls('re.Pattern', [object])); o.cls.lib = true; const q = { re: rx(p, reFlags(f)) }; ['findall', 'finditer', 'search', 'match', 'fullmatch', 'split'].forEach(n => o.a.set(n, new Builtin(n, s => RE[n](q, s)))); o.a.set('sub', new Builtin('sub', (by, s, ...a) => RE.sub(q, by, s, ...a))); o.a.set('pattern', p); return o; }, IGNORECASE: 2n, I: 2n, MULTILINE: 8n, M: 8n, DOTALL: 16n, S: 16n }),
      string: () => mod('string', { hexdigits: '0123456789abcdefABCDEF', octdigits: '01234567', capwords: s => splitText(s).map(x => STR.capitalize(x)).join(' '), ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz', ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ascii_letters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', punctuation: '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~', whitespace: ' \t\n\r\x0b\x0c' }), operator: () => mod('operator', { itemgetter: (...k) => new Builtin('itemgetter', v => (k.length === 1 ? at(v, k[0]) : new Tuple(k.map(q => at(v, q))))), attrgetter: (...k) => new Builtin('attrgetter', v => (k.length === 1 ? attr(v, k[0]) : new Tuple(k.map(q => attr(v, q))))), add: (a, b) => op2('+', a, b), sub: (a, b) => op2('-', a, b), mul: (a, b) => op2('*', a, b), truediv: (a, b) => op2('/', a, b), floordiv: (a, b) => op2('//', a, b), mod: (a, b) => op2('%', a, b), pow: (a, b) => op2('**', a, b), eq: (a, b) => equal(a, b), ne: (a, b) => !equal(a, b), lt: (a, b) => less(a, b), gt: (a, b) => less(b, a), le: (a, b) => less(a, b) || equal(a, b), ge: (a, b) => less(b, a) || equal(a, b), getitem: (a, b) => at(a, b), not_: a => !truthy(a) }), statistics: () => mod('statistics', { multimode: l => { const x = DICT.most_common((() => { const d = new Dict(); d.kind = 'Counter'; DICT.update(d, l); return d; })()); return x.filter(y => equal(y.items[1], x[0].items[1])).map(y => y.items[0]); }, mean, fmean: l => fl(mean(l)), median: middle, mode: l => DICT.most_common((() => { const d = new Dict(); d.kind = 'Counter'; DICT.update(d, l); return d; })(), 1n)[0].items[0], stdev: l => Math.sqrt(spread(l, 1)), pstdev: l => Math.sqrt(spread(l, 0)), variance: l => spread(l, 1), pvariance: l => spread(l, 0) }),
      dataclasses: () => { const m = mod('dataclasses', { field: (...a) => { const kw = kwOf(a); return { isField: true, make: kw.get('default_factory'), def: kw.get('default') }; }, asdict: o => { const go = v => (v instanceof Obj && v.cls.fields ? toDict(v.cls.fields.map(f => [f.n, go(v.a.get(f.n))])) : Array.isArray(v) ? v.map(go) : v); return go(o); }, astuple: o => new Tuple(o.cls.fields.map(f => o.a.get(f.n))) }); const d = new Builtin('dataclass', (...a) => { const kw = kwOf(a); return { data: true, frozen: truthy(kw.get('frozen', false)), order: truthy(kw.get('order', false)) }; }); d.data = true; m.d.set('dataclass', d); return m; },
      enum: () => { const e = new Cls('Enum', [object]); e.enum = true; const i = new Cls('IntEnum', [e]); i.enum = true; const s = new Cls('StrEnum', [e]); s.enum = true; return mod('enum', { Enum: e, IntEnum: i, StrEnum: s, auto: () => ({ auto: true }) }); }, abc: () => { const a = new Cls('ABC', [object]); return mod('abc', { ABC: a, ABCMeta: a, abstractmethod: f => { f.abstract = true; return f; } }); }, typing: () => { const m = mod('typing', {}); m.any = n => (n === 'NamedTuple' ? new Builtin(n, () => null, true) : new Builtin(n, () => null, true)); return m; }, random: () => mod('random', chance()), datetime: () => fromPy('datetime', DATES, { _dont: n => { throw new Unknown(n); }, _now: () => { notes.add('now'); const d = new Date(); return new Tuple([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), 0].map(back)); } }), time: () => mod('time', { sleep: () => null, time: () => { throw new Unknown('time'); }, perf_counter: () => { throw new Unknown('time'); } }), copy: () => mod('copy', { copy: v => (Array.isArray(v) ? [...v] : v instanceof Dict ? DICT.copy(v) : v instanceof PySet ? toSet([...v.m.values()]) : v), deepcopy: v => { const go = x => (Array.isArray(x) ? x.map(go) : x instanceof Dict ? same(x, [...x.m.values()].map(([k, y]) => [k, go(y)])) : x instanceof Obj ? (() => { const o = new Obj(x.cls); x.a.forEach((y, k) => o.a.set(k, go(y))); return o; })() : x); return go(v); } }), 'collections.abc': () => { const m = mod('collections.abc', {}); m.any = n => new Builtin(n, () => null, true); return m; }, heapq: () => { const push = (h, v) => { h.push(v); const r = order(h, []); h.splice(0, h.length, ...r); return null; }; return mod('heapq', { heappushpop: (h, v) => { push(h, v); return h.shift(); }, heapreplace: (h, v) => { if (!h.length) fail('IndexError', 'index out of range'); const x = h.shift(); push(h, v); return x; }, heappush: push, heappop: h => (h.length ? h.shift() : fail('IndexError', 'index out of range')), heapify: h => { const r = order(h, []); h.splice(0, h.length, ...r); return null; }, nlargest: (n, l, ...a) => { const kw = kwOf(a); return order(list(l), [new Kw(new Map([...kw.m, ['reverse', true]]))]).slice(0, Number(n)); }, nsmallest: (n, l, ...a) => order(list(l), a).slice(0, Number(n)) }); },
    };
    const cached = f => { const m = new Map(); const g = new Builtin(f.name, (...a) => { const k = a.map(key).join('|'); if (!m.has(k)) m.set(k, call(f, a)); return m.get(k); }); g.doc = f.doc; return g; };
    const loaded = new Map(); const module = n => { if (!MODS[n]) { const e = new Unknown(n); e.module = n; throw e; } if (!loaded.has(n)) loaded.set(n, MODS[n]()); return loaded.get(n); };

    /* from outside: values of JavaScript and back */
    const text0 = v => showView(v) || repr(v); const valuesOf = s => { const o = {}; for (let x = s; x; x = x.up) x.v.forEach((v, k) => { if (k in o || v instanceof Fn || v instanceof Builtin || v instanceof Mod || v instanceof Cls) return; try { o[k] = text0(v).slice(0, 400); } catch (e) { /* an own __repr__ can fail, too */ } }); return o; }; const done = more => ({ out: out.join(''), notes: [...notes], steps, ...(written.size ? { files: Object.fromEntries([...written].map(n => [n, disk.get(n)])) } : {}), ...more });
    try {
      const tree = parse(code).all(); exec(tree, G);
      const calls = (opt.calls || []).map(c => { line = 0; const n = out.length; try { const v = ev(parse(c).expr(), G); const e = { value: text0(v), type: TYPE(v), out: out.slice(n).join('') }; out.length = n; return e; } catch (e) { if (!(e instanceof Raised)) throw e; const r = { error: `${e.obj.cls.shown || e.obj.cls.name}${str(e.obj) ? `: ${str(e.obj)}` : ''}`, kind: e.obj.cls.name, line: e.line, vars: valuesOf(e.at), out: out.slice(n).join('') }; out.length = n; depth = 0; return r; } });
      return done({ calls, last: opt.last && opt.last.v !== undefined ? text0(opt.last.v) : '' });
    } catch (e) {
      // the program ends itself, a text goes to the error output
      if (e instanceof Raised && isSub(e.obj.cls, E.SystemExit)) { const c = e.obj.a.get('args').items[0]; return done({ calls: [], ended: true, says: typeof c === 'string' ? c : '' }); }
      if (e instanceof Raised) return done({ error: `${e.obj.cls.shown || e.obj.cls.name}${str(e.obj) ? `: ${str(e.obj)}` : ''}`, kind: e.obj.cls.name, line: e.line || line, vars: valuesOf(e.at) });
      if (e instanceof Unknown) return done({ unknown: e.message, long: !!e.long, ask: e.ask, module: e.module, file: e.file, env: e.env, line }); if (e instanceof RangeError) return depth > 150 ? done({ error: 'RecursionError: maximum recursion depth exceeded', kind: 'RecursionError', line }) : done({ unknown: 'stack' }); if (e instanceof TypeError || e instanceof SyntaxError) return done({ unknown: `inside: ${e.message}` }); throw e;
    }
  };

  FakeLLM.pyRun = run;
})();
