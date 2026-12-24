"""The translation module: SAP Document Translation before the prompt goes to the model (input) and after the answer (output)."""
from enum import Enum

from .base import ABCBaseModel, Field


class TranslationType(str, Enum):
    SAP_DOCUMENT_TRANSLATION = "sap_document_translation"


class SAPDocumentTranslationApplyToSelector(ABCBaseModel):
    """Which parts are translated: category "placeholders" with the names in items, or "template_roles" with roles in items."""
    category: str
    items: list[str]
    source_language: str | None = None


class TranslationConfig(ABCBaseModel):
    source_language: str | None = None
    target_language: str


class InputTranslationConfig(TranslationConfig):
    apply_to: list[SAPDocumentTranslationApplyToSelector] | None = None


class OutputTranslationConfig(ABCBaseModel):
    source_language: str | None = None
    target_language: str | SAPDocumentTranslationApplyToSelector


class SAPDocumentTranslation(ABCBaseModel):
    type_: TranslationType = Field(TranslationType.SAP_DOCUMENT_TRANSLATION, alias="type")
    config: TranslationConfig


class SAPDocumentTranslationInput(ABCBaseModel):
    type_: TranslationType = Field(TranslationType.SAP_DOCUMENT_TRANSLATION, alias="type")
    translate_messages_history: bool | None = None
    config: InputTranslationConfig


class SAPDocumentTranslationOutput(ABCBaseModel):
    type_: TranslationType = Field(TranslationType.SAP_DOCUMENT_TRANSLATION, alias="type")
    config: OutputTranslationConfig


class TranslationModuleConfig(ABCBaseModel):
    input: SAPDocumentTranslationInput | SAPDocumentTranslation | None = None
    output: SAPDocumentTranslationOutput | SAPDocumentTranslation | None = None
