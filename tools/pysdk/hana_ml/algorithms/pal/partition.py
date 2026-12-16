"""hana_ml.algorithms.pal.partition: train_test_val_split calls PAL_PARTITION."""
from hana_ml.dataframe import DataFrame, quotename
from ._util import run, tmp

_METHODS = {"random": 0, "stratified": 1}


def train_test_val_split(data, id_column=None, random_seed=None, thread_ratio=None, partition_method="random",
                         stratified_column=None, training_percentage=None, testing_percentage=None,
                         validation_percentage=None, training_size=None, testing_size=None, validation_size=None):
    """Split a DataFrame into training, testing and validation DataFrames (returned in that order)."""
    cc = data.connection_context
    cols = data.columns
    key = id_column or cols[0]
    if key not in cols:
        raise ValueError(f"id_column {key!r} is not a column of the DataFrame")
    if partition_method not in _METHODS:
        raise ValueError("partition_method must be 'random' or 'stratified'")
    if partition_method == "stratified" and not stratified_column:
        raise ValueError("stratified_column is required when partition_method is 'stratified'")
    tr = 0.8 if training_percentage is None else float(training_percentage)
    te = 0.1 if testing_percentage is None else float(testing_percentage)
    va = 0.1 if validation_percentage is None else float(validation_percentage)
    ordered = DataFrame(cc, f"SELECT {quotename(key)}, {', '.join(quotename(c) for c in cols if c != key)} FROM ({data.select_statement})")
    res = tmp("PARTITION_RESULT")
    run(cc, "PAL_PARTITION", [ordered],
        [("PARTITION_METHOD", _METHODS[partition_method]), ("STRATIFIED_COLUMN", stratified_column),
         ("RANDOM_SEED", random_seed), ("TRAINING_PERCENT", tr), ("TESTING_PERCENT", te), ("VALIDATION_PERCENT", va)],
        [res])
    sel = ", ".join("D." + quotename(c) for c in cols)

    def part(n):
        return DataFrame(cc, f"SELECT {sel} FROM ({data.select_statement}) D JOIN {res} P ON D.{quotename(key)} = P.{quotename(key)} WHERE P.PARTITION_TYPE = {n}")
    return part(1), part(2), part(3)
