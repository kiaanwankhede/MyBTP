"""RPTException: an error answer of the RPT service."""


class RPTException(Exception):
    def __init__(self, status, detail=None):
        self.status = status
        self.detail = detail
        where = "; ".join((".".join(str(x) for x in d.loc) + ": " if d.loc else "") + d.msg for d in detail or [])
        super().__init__(f"{status.message} (code {status.code})" + (f": {where}" if where else ""))
