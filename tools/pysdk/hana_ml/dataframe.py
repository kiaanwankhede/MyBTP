"""hana_ml.dataframe: a DataFrame is a SELECT statement that runs in SAP HANA; collect() brings the rows to pandas."""
from hdbcli import dbapi

_n = {"i": 0}


def quotename(name):
    return '"' + str(name).replace('"', '""') + '"'


class ConnectionContext:
    def __init__(self, address="", port=0, user="", password="", autocommit=True, packetsize=None, userkey=None,
                 encrypt=None, sslValidateCertificate=None, **kw):
        self.connection = dbapi.connect(address, port, user, password)
        self.address, self.port, self.user = address, port, user

    def sql(self, sql):
        return DataFrame(self, sql)

    def table(self, table, schema=None, save_source=True):
        name = (quotename(schema) + "." if schema else "") + quotename(table)
        return DataFrame(self, f"SELECT * FROM {name}")

    def _one(self, sql, params=None):
        c = self.connection.cursor()
        c.execute(sql, params)
        return c.fetchall()

    def get_current_schema(self):
        return self._one("SELECT CURRENT_SCHEMA FROM DUMMY")[0][0]

    def hana_version(self):
        try:
            return self._one("SELECT VERSION FROM M_DATABASE")[0][0]
        except dbapi.Error:
            return "4.00.000.00 (SAP HANA Cloud)"

    def has_table(self, table, schema=None):
        try:
            self._one(f"SELECT COUNT(*) FROM {(quotename(schema) + '.') if schema else ''}{quotename(table)}")
            return True
        except dbapi.Error:
            return False

    def drop_table(self, table, schema=None):
        self._one(f"DROP TABLE {(quotename(schema) + '.') if schema else ''}{quotename(table)}")

    def close(self):
        self.connection.close()


class DataFrame:
    def __init__(self, connection_context, select_statement, name=None):
        self.connection_context = connection_context
        self.select_statement = select_statement
        _n["i"] += 1
        self.name = name or f"DT_{_n['i']}"

    def _run(self, sql=None):
        c = self.connection_context.connection.cursor()
        c.execute(sql or self.select_statement)
        return [d[0] for d in c.description], c.fetchall()

    @property
    def columns(self):
        return self._run(f"SELECT TOP 0 * FROM ({self.select_statement})")[0]

    def collect(self, fetch_size=32000, geometries=True, convert_geo_to_shapely=True):
        try:
            import pandas as pd
        except ImportError:
            raise ImportError("hana_ml needs pandas: run pip install pandas") from None
        cols, rows = self._run()
        return pd.DataFrame([list(r) for r in rows], columns=cols)

    def head(self, n=5):
        return DataFrame(self.connection_context, f"SELECT TOP {int(n)} * FROM ({self.select_statement})")

    def count(self):
        return self._run(f"SELECT COUNT(*) FROM ({self.select_statement})")[1][0][0]

    def select(self, *cols):
        return DataFrame(self.connection_context, f"SELECT {', '.join(quotename(c) if not isinstance(c, tuple) else f'{c[0]} AS {quotename(c[1])}' for c in cols)} FROM ({self.select_statement})")

    def filter(self, condition):
        return DataFrame(self.connection_context, f"SELECT * FROM ({self.select_statement}) WHERE {condition}")

    def sort(self, cols, desc=False):
        cols = [cols] if isinstance(cols, str) else cols
        return DataFrame(self.connection_context, f"SELECT * FROM ({self.select_statement}) ORDER BY {', '.join(quotename(c) for c in cols)}{' DESC' if desc else ''}")

    def deselect(self, cols):
        cols = [cols] if isinstance(cols, str) else list(cols)
        keep = [c for c in self.columns if c not in cols]
        return DataFrame(self.connection_context, f"SELECT {', '.join(quotename(c) for c in keep)} FROM ({self.select_statement})")

    def distinct(self, cols=None):
        cols = [cols] if isinstance(cols, str) else (list(cols) if cols else None)
        what = ", ".join(quotename(c) for c in cols) if cols else "*"
        return DataFrame(self.connection_context, f"SELECT DISTINCT {what} FROM ({self.select_statement})")

    def agg(self, agg_list, group_by=None):
        """agg_list: [(function, column, alias)], for example [('count', 'FRAUD', 'N')]."""
        group_by = [group_by] if isinstance(group_by, str) else (list(group_by) if group_by else [])
        parts = [quotename(g) for g in group_by] + [f"{f.upper()}({quotename(c)}) AS {quotename(a)}" for f, c, a in agg_list]
        gb = f" GROUP BY {', '.join(quotename(g) for g in group_by)}" if group_by else ""
        return DataFrame(self.connection_context, f"SELECT {', '.join(parts)} FROM ({self.select_statement}){gb}")

    def __repr__(self):
        return f"<hana_ml.dataframe.DataFrame object: {self.select_statement[:120]}>"


def create_dataframe_from_pandas(connection_context, pandas_df, table_name, schema=None, force=False, replace=False, **kw):
    full = (quotename(schema) + "." if schema else "") + quotename(table_name)
    cur = connection_context.connection.cursor()
    if force:
        try:
            cur.execute(f"DROP TABLE {full}")
        except dbapi.Error:
            pass
    def typ(dt):
        s = str(dt)
        return "INTEGER" if s.startswith("int") else "DOUBLE" if s.startswith("float") else "BOOLEAN" if s == "bool" else "NVARCHAR(5000)"
    if force or not connection_context.has_table(table_name, schema):
        cur.execute(f"CREATE COLUMN TABLE {full} ({', '.join(f'{quotename(c)} {typ(t)}' for c, t in pandas_df.dtypes.items())})")
    ph = ", ".join("?" * len(pandas_df.columns))
    cur.executemany(f"INSERT INTO {full} VALUES ({ph})", [tuple(r) for r in pandas_df.itertuples(index=False)])
    return connection_context.table(table_name, schema)
