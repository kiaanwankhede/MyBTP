"""Helpers shared by the PAL wrappers: parameter tables, temporary names, running a PAL procedure."""
import itertools
import json

from hana_ml.dataframe import DataFrame, quotename

_seq = itertools.count(1)


def tmp(prefix):
    return f"#PAL_{prefix}_{next(_seq)}_TBL"


def run(cc, proc, inputs, params, outputs):
    """Write each input DataFrame to a temporary table, fill a parameter table, CALL _SYS_AFL.<proc>, return output names."""
    cur = cc.connection.cursor()
    names = []
    for df in inputs:
        n = tmp("IN")
        cur.execute(f"CREATE LOCAL TEMPORARY COLUMN TABLE {n} AS ({df.select_statement})")
        names.append(n)
    pn = tmp("PARAMETER")
    cur.execute(f"CREATE LOCAL TEMPORARY COLUMN TABLE {pn} (PARAM_NAME NVARCHAR(256), INT_VALUE INTEGER, DOUBLE_VALUE DOUBLE, STRING_VALUE NVARCHAR(5000))")
    for k, v in params:
        if v is None:
            continue
        if isinstance(v, bool):
            row = (k, int(v), None, None)
        elif isinstance(v, int):
            row = (k, v, None, None)
        elif isinstance(v, float):
            row = (k, None, v, None)
        elif isinstance(v, dict):
            row = (k, None, None, json.dumps(v))
        else:
            row = (k, None, None, str(v))
        cur.execute(f"INSERT INTO {pn} VALUES (?, ?, ?, ?)", row)
    outs = []
    for o in outputs:
        try:
            cur.execute(f"DROP TABLE {o}")
        except Exception:  # noqa: BLE001
            pass
        outs.append(o)
    args = ", ".join(names + [pn] + outs)
    try:
        cur.execute(f"CALL _SYS_AFL.{proc}({args})")
    finally:
        for n in names + [pn]:
            try:
                cur.execute(f"DROP TABLE {n}")
            except Exception:  # noqa: BLE001
                pass
    return [DataFrame(cc, f"SELECT * FROM {o}") for o in outs]


def qn(name):
    return quotename(name)
