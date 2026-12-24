"""Names that the evaluation service of SAP AI Core expects."""
SCENARIO = "genai-evaluations"
EXECUTABLE = "genai-evaluations-simplified"
DATASET_KEY = "datasetFolder"  # the input artifact of the executable
DEFAULT_SECRET = "default"  # the service writes its results to the bucket of this object store secret
INPUT_SECRET = "sdk-data"  # the client uploads datasets to the bucket of this one
CHILD_OF = "evaluation.ai.sap.com/child-of"  # the tag that leads from an execution to its runs
FILE_TYPES = ("csv", "json", "jsonl")
ENDED = ("COMPLETED", "DEAD", "STOPPED")

# what a system metric needs for every row, besides the prompt and the answer
NEEDS = {
    "BERT Score": ("reference",), "BLEU": ("reference",), "ROUGE": ("reference",), "Exact Match": ("reference",),
    "Pointwise Correctness": ("reference",), "JSON Schema Match": ("json_schema",), "Language Match": ("language",),
}
