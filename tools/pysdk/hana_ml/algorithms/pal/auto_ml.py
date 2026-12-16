"""hana_ml.algorithms.pal.auto_ml: AutomaticClassification and AutomaticRegression call PAL_AUTOML_FIT,
PAL_PIPELINE_PREDICT and PAL_PIPELINE_SCORE in SAP HANA Cloud."""
import itertools

from hana_ml.dataframe import DataFrame, quotename
from ._util import run

_ids = itertools.count(1)


class _AutoMLBase:
    _type = "classifier"

    def __init__(self, scorings=None, generations=None, population_size=None, offspring_size=None, elite_number=None,
                 min_layer=None, max_layer=None, mutation_rate=None, crossover_rate=None, random_seed=None,
                 config_dict=None, progress_indicator_id=None, fold_num=None, resampling_method=None,
                 max_eval_time_mins=None, early_stop=None, successive_halving=None, min_budget=None, max_budget=None,
                 min_individuals=None, connections=None, alpha=None, delta=None, top_k_connections=None,
                 top_k_pipelines=None, search_method=None, fine_tune_pipeline=None, fine_tune_resource=None, **kw):
        self.scorings = scorings
        self.generations = generations
        self.population_size = population_size
        self.offspring_size = offspring_size
        self.elite_number = elite_number
        self.random_seed = random_seed
        self.config_dict = config_dict
        self.progress_indicator_id = progress_indicator_id
        self.fold_num = fold_num
        self.resampling_method = resampling_method
        self.max_eval_time_mins = max_eval_time_mins
        self.best_pipeline_ = None
        self.model_ = None
        self.info_ = None
        self._n = next(_ids)

    def _cfg(self):
        c = self.config_dict
        if isinstance(c, dict):
            return c
        return c or "default"

    def fit(self, data, key=None, features=None, label=None, pipeline=None, categorical_variable=None,
            background_size=None, background_sampling_seed=None, model_table_name=None, use_explain=None, **kw):
        cc = data.connection_context
        cols = data.columns
        key = key or cols[0]
        label = label or cols[-1]
        if label not in cols:
            raise ValueError(f"label {label!r} is not a column of the DataFrame")
        feats = features or [c for c in cols if c not in (key, label)]
        ordered = DataFrame(cc, f"SELECT {', '.join(quotename(c) for c in [key] + list(feats) + [label])} FROM ({data.select_statement})")
        self._key, self._label, self._feats = key, label, list(feats)
        n = self._n
        best, model, info = f"AUTOML_BEST_PIPELINES_{n}", model_table_name or f"AUTOML_MODEL_{n}", f"AUTOML_INFO_{n}"
        params = [("PIPELINE_TYPE", self._type), ("HAS_ID", 1), ("DEPENDENT_VARIABLE", label),
                  ("GENERATIONS", self.generations), ("POPULATION_SIZE", self.population_size),
                  ("OFFSPRING_SIZE", self.offspring_size), ("ELITE_NUMBER", self.elite_number),
                  ("RANDOM_SEED", self.random_seed), ("FOLD_NUM", self.fold_num),
                  ("RESAMPLING_METHOD", self.resampling_method), ("SCORINGS", self.scorings),
                  ("PROGRESS_INDICATOR_ID", self.progress_indicator_id)]
        cfg = self._cfg()
        params.append(("CONFIG_DICT", cfg if isinstance(cfg, dict) else str(cfg)))
        if pipeline is not None:
            params.append(("PIPELINE", pipeline))
            self.model_, self.info_ = run(cc, "PAL_PIPELINE_FIT", [ordered], params, [model, info])
            self.best_pipeline_ = None
        else:
            self.best_pipeline_, self.model_, self.info_ = run(cc, "PAL_AUTOML_FIT", [ordered], params, [best, model, info])
        return self

    def _model_df(self):
        if self.model_ is None:
            raise ValueError("Model not initialized. Perform a fit first.")
        return self.model_

    def predict(self, data, key=None, features=None, model=None, show_explainer=False, **kw):
        cc = data.connection_context
        key = key or getattr(self, "_key", None) or data.columns[0]
        feats = features or [c for c in data.columns if c != key and c != getattr(self, "_label", None)]
        ordered = DataFrame(cc, f"SELECT {', '.join(quotename(c) for c in [key] + list(feats))} FROM ({data.select_statement})")
        n = self._n
        res, stats = run(cc, "PAL_PIPELINE_PREDICT", [ordered, model or self._model_df()], [("HAS_ID", 1)],
                         [f"AUTOML_PREDICT_RESULT_{n}", f"AUTOML_PREDICT_STATS_{n}"])
        return res

    def score(self, data, key=None, features=None, label=None, model=None, **kw):
        cc = data.connection_context
        key = key or getattr(self, "_key", None) or data.columns[0]
        label = label or getattr(self, "_label", None) or data.columns[-1]
        feats = features or [c for c in data.columns if c not in (key, label)]
        ordered = DataFrame(cc, f"SELECT {', '.join(quotename(c) for c in [key] + list(feats) + [label])} FROM ({data.select_statement})")
        n = self._n
        res, stats = run(cc, "PAL_PIPELINE_SCORE", [ordered, model or self._model_df()], [("HAS_ID", 1)],
                         [f"AUTOML_SCORE_RESULT_{n}", f"AUTOML_SCORE_STATS_{n}"])
        return res, stats

    def get_best_pipeline(self):
        if self.best_pipeline_ is None:
            raise ValueError("No AutoML search has been run: call fit without pipeline first.")
        return self.best_pipeline_.collect().iloc[0]["PIPELINE"]


class AutomaticClassification(_AutoMLBase):
    _type = "classifier"


class AutomaticRegression(_AutoMLBase):
    _type = "regressor"
