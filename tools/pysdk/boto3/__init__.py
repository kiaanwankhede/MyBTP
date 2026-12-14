"""boto3 1.37.4 (MyBTP practice build): the S3 client calls SAP's evaluation tutorials use. The buckets are the object
stores behind the SAP AI Core object store secrets of MyBTP, so a file uploaded here is what an artifact URL
ai://<secret>/<path> points to, and the results of an evaluation can be downloaded from here."""
import datetime as _dt
import json
import os

from js import MYBTP_PY
from botocore.exceptions import ClientError, NoCredentialsError

__version__ = "1.37.4"


def _call(op, **kw):
    kw["op"] = op
    return json.loads(MYBTP_PY.s3(json.dumps(kw, default=str)))


def _raise(r, operation):
    if r.get("ok"):
        return r
    raise ClientError({"Error": {"Code": r.get("code", "Error"), "Message": r.get("message", "")}, "ResponseMetadata": {"HTTPStatusCode": r.get("status", 400)}}, operation)


class _Body:
    def __init__(self, data):
        self._data = data if isinstance(data, bytes) else str(data).encode()

    def read(self, n=-1):
        d, self._data = (self._data, b"") if n is None or n < 0 else (self._data[:n], self._data[n:])
        return d


def _build_sqlite(tables, path):
    import sqlite3
    if os.path.exists(path):
        os.remove(path)
    con = sqlite3.connect(path)
    for name, rows in tables.items():
        cols = list(rows[0].keys()) if rows else ["id"]
        con.execute(f'CREATE TABLE "{name}" ({", ".join(chr(34) + c + chr(34) for c in cols)})')
        con.executemany(f'INSERT INTO "{name}" VALUES ({", ".join("?" for _ in cols)})', [tuple(r.get(c) for c in cols) for r in rows])
    con.commit()
    con.close()


class _Paginator:
    def __init__(self, client):
        self.client = client

    def paginate(self, Bucket, Prefix="", **kw):
        return [self.client.list_objects_v2(Bucket=Bucket, Prefix=Prefix)]


class S3Client:
    def __init__(self, aws_access_key_id=None, aws_secret_access_key=None, region_name=None, **kw):
        self._key = aws_access_key_id or os.environ.get("AWS_ACCESS_KEY_ID")
        self._secret = aws_secret_access_key or os.environ.get("AWS_SECRET_ACCESS_KEY")
        self.region = region_name or os.environ.get("AWS_DEFAULT_REGION") or "eu-central-1"

    def _creds(self):
        if not self._key or not self._secret:
            raise NoCredentialsError()

    def upload_file(self, Filename, Bucket, Key, ExtraArgs=None, **kw):
        self._creds()
        with open(Filename, "rb") as f:
            data = f.read()
        _raise(_call("put", bucket=Bucket, key=Key, text=data.decode("utf-8", "replace")), "PutObject")

    def put_object(self, Bucket, Key, Body=b"", **kw):
        self._creds()
        data = Body.read() if hasattr(Body, "read") else Body
        data = data.decode("utf-8", "replace") if isinstance(data, (bytes, bytearray)) else str(data)
        _raise(_call("put", bucket=Bucket, key=Key, text=data), "PutObject")
        return {"ETag": '"%032x"' % (abs(hash(data)) % (1 << 128)), "ResponseMetadata": {"HTTPStatusCode": 200}}

    def _get(self, Bucket, Key, operation):
        self._creds()
        return _raise(_call("get", bucket=Bucket, key=Key), operation)

    def download_file(self, Bucket, Key, Filename, **kw):
        r = self._get(Bucket, Key, "HeadObject")
        d = os.path.dirname(Filename)
        if d:
            os.makedirs(d, exist_ok=True)
        if r.get("gen") == "evaldb":
            _build_sqlite(r["tables"], Filename)
            return
        with open(Filename, "w", encoding="utf-8") as f:
            f.write(r.get("text", ""))

    def get_object(self, Bucket, Key, **kw):
        r = self._get(Bucket, Key, "GetObject")
        if r.get("gen") == "evaldb":
            tmp = "/tmp/_mybtp_results.db"
            _build_sqlite(r["tables"], tmp)
            with open(tmp, "rb") as f:
                data = f.read()
        else:
            data = r.get("text", "").encode()
        return {"Body": _Body(data), "ContentLength": len(data), "ContentType": r.get("ct", "binary/octet-stream"), "ResponseMetadata": {"HTTPStatusCode": 200}}

    def list_objects_v2(self, Bucket, Prefix="", MaxKeys=1000, **kw):
        self._creds()
        r = _raise(_call("list", bucket=Bucket, prefix=Prefix), "ListObjectsV2")
        out = {"Name": Bucket, "Prefix": Prefix, "KeyCount": len(r["objects"]), "MaxKeys": MaxKeys, "IsTruncated": False, "ResponseMetadata": {"HTTPStatusCode": 200}}
        if r["objects"]:
            out["Contents"] = [{"Key": o["key"], "Size": o["size"], "LastModified": _dt.datetime.fromisoformat(o["t"].replace("Z", "+00:00")), "StorageClass": "STANDARD"} for o in r["objects"]]
        return out

    def delete_object(self, Bucket, Key, **kw):
        self._creds()
        _call("del", bucket=Bucket, key=Key)
        return {"ResponseMetadata": {"HTTPStatusCode": 204}}

    def head_bucket(self, Bucket, **kw):
        self._creds()
        _raise(_call("list", bucket=Bucket, prefix="~none~"), "HeadBucket")
        return {"ResponseMetadata": {"HTTPStatusCode": 200}}

    def get_paginator(self, name):
        if name != "list_objects_v2":
            raise NotImplementedError(f"The practice S3 client has no paginator {name}")
        return _Paginator(self)


def client(service_name, region_name=None, aws_access_key_id=None, aws_secret_access_key=None, **kw):
    if service_name != "s3":
        raise ValueError(f"The practice boto3 has only the s3 client, not {service_name}")
    return S3Client(aws_access_key_id, aws_secret_access_key, region_name)


class Session:
    def __init__(self, aws_access_key_id=None, aws_secret_access_key=None, region_name=None, **kw):
        self.kw = dict(aws_access_key_id=aws_access_key_id, aws_secret_access_key=aws_secret_access_key, region_name=region_name)

    def client(self, service_name, **kw):
        return client(service_name, **{**self.kw, **kw})
