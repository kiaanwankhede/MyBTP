"""Files in an S3 bucket: datasets as lists of rows, and the SQLite file with the results of a job."""
import csv
import io
import json
import os
import sqlite3
import tempfile


def load_boto3():
    """The AWS library comes with an extra of the SDK, so it can be missing."""
    try:
        import boto3
    except ModuleNotFoundError as e:
        raise ModuleNotFoundError('Evaluations keep their files in Amazon S3 and need boto3: pip install "sap-ai-sdk-gen[amazon]"', name="boto3") from e
    return boto3


class S3FileClient:
    def __init__(self, bucket, aws_access_key_id, aws_secret_access_key, region=None):
        self.bucket = bucket
        self.s3 = load_boto3().client("s3", aws_access_key_id=aws_access_key_id, aws_secret_access_key=aws_secret_access_key, region_name=region)

    def _write(self, key, text):
        self.s3.put_object(Bucket=self.bucket, Key=key, Body=text.encode())

    def _read(self, key):
        return self.s3.get_object(Bucket=self.bucket, Key=key)["Body"].read().decode("utf-8-sig")

    def upload_csv(self, rows, key):
        out = io.StringIO()
        table = csv.DictWriter(out, fieldnames=list(rows[0]) if rows else [])
        table.writeheader()
        table.writerows(rows)
        self._write(key, out.getvalue())

    def upload_json(self, rows, key):
        self._write(key, json.dumps(rows, ensure_ascii=False, indent=2))

    def upload_jsonl(self, rows, key):
        self._write(key, "\n".join(json.dumps(r, ensure_ascii=False) for r in rows))

    def read_csv(self, key):
        return parse_rows(self._read(key), "csv")

    def read_json(self, key):
        return parse_rows(self._read(key), "json")

    def read_jsonl(self, key):
        return parse_rows(self._read(key), "jsonl")

    def find(self, prefix, ending):
        """The keys below a prefix that end like this."""
        page = self.s3.list_objects_v2(Bucket=self.bucket, Prefix=prefix)
        return [o["Key"] for o in page.get("Contents", []) if o["Key"].endswith(ending)]

    def get_sqlitedb_tables_data_from_s3(self, key):
        """All tables of a SQLite file: {name of the table: [rows as dictionaries]}"""
        path = os.path.join(tempfile.mkdtemp(), os.path.basename(key))
        self.s3.download_file(self.bucket, key, path)
        with sqlite3.connect(path) as con:
            con.row_factory = sqlite3.Row
            names = [r["name"] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
            return {n: [dict(r) for r in con.execute(f'SELECT * FROM "{n}"')] for n in names}


def parse_rows(text, file_type):
    """The rows of a file as dictionaries."""
    if file_type == "csv":
        return list(csv.DictReader(io.StringIO(text)))
    if file_type == "jsonl":
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    data = json.loads(text)
    return data if isinstance(data, list) else [data]
