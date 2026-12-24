"""Text, pictures and files as parts of one message, and marks for the prompt cache."""
import base64
import mimetypes
import os
from enum import Enum
from typing import Literal

from .base import ABCBaseModel, Field


class CacheControl(ABCBaseModel):
    """The end of a part that the model provider keeps for the next requests (Claude and Nova). ttl, for example "1h", where the model offers it."""
    type: Literal["ephemeral"] = "ephemeral"
    ttl: str | None = None


class TextPart(ABCBaseModel):
    type_: Literal["text"] = Field("text", alias="type")
    text: str
    cache_control: CacheControl | None = None


class ImageDetailLevel(str, Enum):
    """How closely the model looks at a picture. high costs more tokens."""
    AUTO = "auto"
    LOW = "low"
    HIGH = "high"


class ImageUrl(ABCBaseModel):
    url: str
    detail: ImageDetailLevel | None = None


class ImagePart(ABCBaseModel):
    type_: Literal["image_url"] = Field("image_url", alias="type")
    image_url: ImageUrl
    cache_control: CacheControl | None = None


class FileData(ABCBaseModel):
    file_data: str
    filename: str | None = None


class FilePart(ABCBaseModel):
    type_: Literal["file"] = Field("file", alias="type")
    file: FileData
    cache_control: CacheControl | None = None


def _data_url(file_path, mime_type, kind):
    """The content of a file as a data URL."""
    path = os.path.expanduser(str(file_path))
    if not os.path.isfile(path):
        raise FileNotFoundError(f"{kind} file not found: {file_path}")
    mime = mime_type or mimetypes.guess_type(path)[0]
    if not mime:
        raise ValueError(f"Cannot tell the MIME type of {file_path}. Pass it as mime_type.")
    with open(path, "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode('ascii')}", mime


class ImageItem(ABCBaseModel):
    """A picture for a message: a web address or a data URL."""
    url: str
    detail: ImageDetailLevel | None = None

    @classmethod
    def from_file(cls, file_path, mime_type=None, detail=None):
        """A picture from a local file. The MIME type comes from the file name when it is not given."""
        url, mime = _data_url(file_path, mime_type, "Image")
        if not mime.startswith("image/"):
            raise ValueError(f"{file_path} is no picture (MIME type {mime}).")
        return cls(url=url, detail=detail)

    def part(self):
        return ImagePart(image_url=ImageUrl(url=self.url, detail=self.detail))


class FileItem(ABCBaseModel):
    """A file for a message, for example a PDF: a data URL and the name of the file."""
    file_data: str
    filename: str | None = None

    @classmethod
    def from_file(cls, file_path, mime_type=None, filename=None):
        """A local file. The MIME type comes from the file name when it is not given."""
        url, _ = _data_url(file_path, mime_type, "Input")
        return cls(file_data=url, filename=filename or os.path.basename(str(file_path)))

    def part(self):
        return FilePart(file=FileData(file_data=self.file_data, filename=self.filename))
