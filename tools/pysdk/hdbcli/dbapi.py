"""PEP 249 interface: connect(address, port, user, password, ...), Connection, Cursor, exceptions."""
import _mybtp

apilevel = "2.0"
threadsafety = 1
paramstyle = "qmark"


class Warning(Exception):  # noqa: A001
    pass


class Error(Exception):
    def __init__(self, errorcode=0, errortext=""):
        self.errorcode, self.errortext = errorcode, errortext
        super().__init__(errorcode, errortext)


class InterfaceError(Error):
    pass


class DatabaseError(Error):
    pass


class OperationalError(DatabaseError):
    pass


class ProgrammingError(DatabaseError):
    pass


class IntegrityError(DatabaseError):
    pass


class DataError(DatabaseError):
    pass


class NotSupportedError(DatabaseError):
    pass


def _raise(r):
    code = r.get("code") or 0
    text = r.get("text") or r.get("err") or "error"
    cls = {10: OperationalError, 301: IntegrityError, 259: ProgrammingError, 257: ProgrammingError, 260: ProgrammingError,
           362: ProgrammingError, 288: ProgrammingError}.get(code, DatabaseError if code else OperationalError)
    raise cls(code, text)


class ResultRow(tuple):
    def __new__(cls, values, names):
        r = super().__new__(cls, values)
        r.column_names = names
        return r

    def __getitem__(self, k):
        if isinstance(k, str):
            return tuple.__getitem__(self, [c.upper() for c in self.column_names].index(k.upper()))
        return tuple.__getitem__(self, k)


class Cursor:
    arraysize = 1

    def __init__(self, conn):
        self.connection = conn
        self.description = None
        self.rowcount = -1
        self._rows = []
        self._i = 0
        self.closed = False

    def execute(self, operation, parameters=None, *args):
        if self.closed:
            raise ProgrammingError(0, "Cursor is closed")
        if args:
            parameters = (parameters,) + args
        if isinstance(parameters, dict):
            raise NotSupportedError(0, "Use ? placeholders and a list or tuple of values")
        r = _mybtp.hana("exec", **self.connection._cred(), sql=operation, params=list(parameters or []))
        if r.get("type") == "err":
            _raise(r)
        if r.get("type") == "rs":
            names = r["cols"]
            types = r.get("types") or ["NVARCHAR"] * len(names)
            self.description = tuple((n, t, None, None, None, None, 1) for n, t in zip(names, types))
            self._rows = [ResultRow(tuple(x), names) for x in r["rows"]]
            self.rowcount = len(self._rows)
        else:
            self.description = None
            self._rows = []
            self.rowcount = r.get("count", -1)
        self._i = 0
        return self.description is not None

    def executemany(self, operation, seq_of_parameters):
        n = 0
        for p in seq_of_parameters:
            self.execute(operation, p)
            n += max(self.rowcount, 0)
        self.rowcount = n
        return (1,) * n

    def fetchone(self):
        if self._i >= len(self._rows):
            return None
        self._i += 1
        return self._rows[self._i - 1]

    def fetchmany(self, size=None):
        size = size or self.arraysize
        out = self._rows[self._i:self._i + size]
        self._i += len(out)
        return out

    def fetchall(self):
        out = self._rows[self._i:]
        self._i = len(self._rows)
        return out

    def callproc(self, procname, parameters=()):
        self.execute(f"CALL {procname}({', '.join('?' * len(parameters))})", parameters)

    def close(self):
        self.closed = True

    def __iter__(self):
        while True:
            r = self.fetchone()
            if r is None:
                return
            yield r

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


class Connection:
    def __init__(self, address, port, user, password, **kw):
        self.address, self.port, self.user, self.password = address, int(port or 0), user, password
        r = _mybtp.hana("connect", host=address, port=self.port, user=user, password=password)
        if not r.get("ok"):
            _raise(r)
        self.inst = r["inst"]
        self._open = True
        self._autocommit = True

    def _cred(self):
        if not self._open:
            raise ProgrammingError(0, "Connection is closed")
        return {"inst": self.inst, "user": self.user, "password": self.password}

    def cursor(self):
        return Cursor(self)

    def commit(self):
        pass

    def rollback(self):
        pass

    def close(self):
        self._open = False

    def isconnected(self):
        return self._open

    def setautocommit(self, auto=True):
        self._autocommit = auto

    def getautocommit(self):
        return self._autocommit

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


def connect(address="", port=0, user="", password="", encrypt=None, sslValidateCertificate=None, **kw):
    if not address:
        raise Error(-10709, "Connection failed (RTE:[89006] System call 'connect' failed, rc=111:Connection refused (localhost:0))")
    return Connection(address, port, user or kw.get("userkey", ""), password, **kw)
