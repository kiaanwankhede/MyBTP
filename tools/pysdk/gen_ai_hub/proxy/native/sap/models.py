"""Request models of SAP RPT-1 (predict endpoint): RPTRequest with a PredictionConfig of TargetColumns."""
import math


def _clean(v):
    # pandas NaN and numpy scalars become JSON-friendly values
    try:
        if isinstance(v, float) and math.isnan(v):
            return None
    except Exception:
        pass
    if hasattr(v, "item") and not isinstance(v, (str, bytes)):
        try:
            return v.item()
        except Exception:
            pass
    return v


class _Model:
    _fields = ()

    def model_dump(self, exclude_none=True):
        out = {}
        for f in self._fields:
            v = getattr(self, f, None)
            if v is None and exclude_none:
                continue
            out[f] = _dump(v)
        return out

    dict = model_dump

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{f}={getattr(self, f, None)!r}' for f in self._fields)})"


def _dump(v):
    if isinstance(v, _Model):
        return v.model_dump()
    if isinstance(v, list):
        return [_dump(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _dump(x) for k, x in v.items()}
    return _clean(v)


class TargetColumn(_Model):
    _fields = ("name", "prediction_placeholder", "task_type")

    def __init__(self, name, prediction_placeholder="[PREDICT]", task_type=None):
        if task_type not in (None, "regression", "classification"):
            raise ValueError(f"task_type must be 'regression' or 'classification', not {task_type!r}")
        self.name = name
        self.prediction_placeholder = prediction_placeholder
        self.task_type = task_type


class PredictionConfig(_Model):
    _fields = ("target_columns",)

    def __init__(self, target_columns):
        if not target_columns:
            raise ValueError("target_columns needs at least one TargetColumn")
        self.target_columns = list(target_columns)


class RPTRequest(_Model):
    _fields = ("prediction_config", "index_column", "rows", "columns", "data_schema", "parse_data_types")

    def __init__(self, prediction_config, index_column=None, rows=None, columns=None, data_schema=None, parse_data_types=None):
        if rows is None and columns is None:
            raise ValueError("Give the data as rows (a list of dicts) or columns (a dict of lists)")
        self.prediction_config = prediction_config
        self.index_column = index_column
        self.rows = rows
        self.columns = columns
        self.data_schema = data_schema
        self.parse_data_types = parse_data_types


class Prediction:
    def __init__(self, d):
        self.prediction = d.get("prediction")
        self.confidence = d.get("confidence")
        self.confidence_interval = d.get("confidence_interval")

    def __repr__(self):
        return f"Prediction(prediction={self.prediction!r}, confidence={self.confidence!r})"


class RPTResponse:
    def __init__(self, d):
        self._raw = d
        self.id = d.get("id")
        self.metadata = d.get("metadata") or {}
        self.status = d.get("status") or {}
        self.predictions = []
        for p in d.get("predictions") or []:
            self.predictions.append({k: ([Prediction(x) for x in v] if isinstance(v, list) else v) for k, v in p.items()})

    def model_dump(self):
        return self._raw

    def __repr__(self):
        return f"RPTResponse(id={self.id!r}, predictions={len(self.predictions)})"
