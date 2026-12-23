"""Request and answer of SAP RPT (/predict). The classes take keyword arguments only, check them and, like the SDK's,
ignore arguments they do not know."""
import math


class ValidationError(ValueError):
    pass


def _clean(v):
    # missing values of pandas become null, numpy numbers become plain ones, dates become text
    if isinstance(v, float) and math.isnan(v):
        return None
    if type(v).__name__ in ("NaTType", "NAType"):
        return None
    if hasattr(v, "isoformat"):
        return v.isoformat()
    if hasattr(v, "item") and not isinstance(v, (str, bytes)):
        return _clean(v.item())
    return v


def dump(v):
    if isinstance(v, BaseModel):
        return v.model_dump()
    if isinstance(v, (list, tuple)):
        return [dump(x) for x in v]
    if isinstance(v, dict):
        return {str(k): dump(x) for k, x in v.items()}
    return _clean(v)


_REQUIRED = object()


class BaseModel:
    _fields = {}

    def __init__(self, **data):
        errors = []
        for name, default in self._fields.items():
            if name not in data and default is _REQUIRED:
                errors.append(f"{name}\n  Field required [type=missing, input_value={data!r:.80}, input_type=dict]")
            setattr(self, name, data.get(name, None if default is _REQUIRED else default))
        if not errors:
            errors = self._check()
        if errors:
            n = len(errors)
            raise ValidationError(f"{n} validation error{'s' if n > 1 else ''} for {type(self).__name__}\n" + "\n".join(errors))

    def _check(self):
        return []

    def model_dump(self, exclude_none=False, **kw):
        out = {f: dump(getattr(self, f)) for f in self._fields}
        return {k: v for k, v in out.items() if v is not None} if exclude_none else out

    def __eq__(self, other):
        return type(self) is type(other) and self.model_dump() == other.model_dump()

    def __repr__(self):
        return f"{type(self).__name__}({', '.join(f'{f}={getattr(self, f)!r}' for f in self._fields)})"


def _literal(name, value, allowed):
    if value in allowed:
        return []
    words = [f"'{a}'" for a in allowed if a is not None]
    text = ", ".join(words[:-1]) + " or " + words[-1]
    return [f"{name}\n  Input should be {text} [type=literal_error, input_value={value!r}, input_type={type(value).__name__}]"]


class DataType(BaseModel):
    _fields = {"dtype": _REQUIRED}

    def _check(self):
        return _literal("dtype", self.dtype, ("string", "numeric", "date"))


class TargetColumn(BaseModel):
    _fields = {"name": _REQUIRED, "prediction_placeholder": "[PREDICT]", "task_type": None}

    def _check(self):
        return _literal("task_type", self.task_type, ("classification", "regression", None))


class PredictionConfig(BaseModel):
    _fields = {"target_columns": _REQUIRED}

    def _check(self):
        self.target_columns = [t if isinstance(t, TargetColumn) else TargetColumn(**t) for t in self.target_columns]
        return []


class RPTRequest(BaseModel):
    _fields = {"prediction_config": _REQUIRED, "index_column": None, "rows": None, "columns": None, "data_schema": None,
               "parse_data_types": True}

    def _check(self):
        if (self.rows is None) == (self.columns is None):
            return ["  Value error, Provide exactly one of rows or columns [type=value_error, input_type=dict]"]
        if isinstance(self.prediction_config, dict):
            self.prediction_config = PredictionConfig(**self.prediction_config)
        if self.data_schema is not None:
            self.data_schema = {k: v if isinstance(v, DataType) else DataType(**v) for k, v in self.data_schema.items()}
        return []

    def model_dump(self, **kw):
        out = super().model_dump(exclude_none=True)
        out["prediction_config"] = {"target_columns": [t.model_dump(exclude_none=True) for t in self.prediction_config.target_columns]}
        return out


class PredictionItem(BaseModel):
    _fields = {"prediction": _REQUIRED, "confidence": None}


class Prediction(dict):
    """One query row: the predicted cells of each target column and the value of the index column."""

    def __init__(self, root):
        super().__init__({k: [PredictionItem(**x) for x in v] if isinstance(v, list) else v for k, v in root.items()})

    @property
    def root(self):
        return self


class ResponseStatus(BaseModel):
    _fields = {"code": _REQUIRED, "message": _REQUIRED}


class ErrorResponseDetails(BaseModel):
    _fields = {"loc": _REQUIRED, "msg": _REQUIRED, "type": _REQUIRED}


class ResponseMetadata(BaseModel):
    _fields = {"num_rows": _REQUIRED, "num_columns": _REQUIRED, "num_predictions": _REQUIRED, "num_query_rows": _REQUIRED}


class RPTResponse(BaseModel):
    _fields = {"id": _REQUIRED, "status": _REQUIRED, "predictions": _REQUIRED, "metadata": _REQUIRED}

    def _check(self):
        self.status = ResponseStatus(**self.status)
        self.predictions = [Prediction(p) for p in self.predictions]
        self.metadata = ResponseMetadata(**self.metadata)
        return []
