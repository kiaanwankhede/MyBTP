class Document:
    def __init__(self, page_content="", metadata=None, id=None, **kw):
        self.page_content = page_content
        self.metadata = metadata or {}
        self.id = id

    def __repr__(self):
        meta = f", metadata={self.metadata!r}" if self.metadata else ""
        return f"Document({'id=' + repr(self.id) + ', ' if self.id else ''}page_content={self.page_content[:300]!r}{meta})"
