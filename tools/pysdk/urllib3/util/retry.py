class Retry:
    """How often a call is repeated, and after which answers. The practice servers never answer with 502 or 503."""

    def __init__(self, total=10, connect=None, read=None, redirect=None, status=None, other=None, allowed_methods=None,
                 status_forcelist=None, backoff_factor=0, raise_on_redirect=True, raise_on_status=True, **kw):
        self.total, self.connect, self.read, self.redirect, self.status = total, connect, read, redirect, status
        self.allowed_methods, self.status_forcelist = allowed_methods, status_forcelist
        self.backoff_factor, self.raise_on_status = backoff_factor, raise_on_status
