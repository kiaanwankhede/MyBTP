"""The masking module: SAP Data Privacy Integration replaces personal data before the prompt goes to the model."""
from enum import Enum
from typing import Literal

from gen_ai_hub.orchestration.models.sap_data_privacy_integration import MaskingMethod, ProfileEntity  # noqa: F401
from .base import ABCBaseModel, Field


class DataMaskingProviderName(str, Enum):
    SAP_DATA_PRIVACY_INTEGRATION = "sap_data_privacy_integration"


class MaskFileInputMethod(str, Enum):
    """What happens to a file in the prompt: masked like the text, or left as it is."""
    ANONYMIZATION = "anonymization"
    SKIP = "skip"


class DPIMethodConstant(ABCBaseModel):
    """Always the same text in place of the value. With pseudonymization a number follows it."""
    method: Literal["constant"] = "constant"
    value: str


class DPIMethodFabricatedData(ABCBaseModel):
    """A made-up value of the same kind, for example another name."""
    method: Literal["fabricated_data"] = "fabricated_data"


class DPIStandardEntity(ABCBaseModel):
    """Something that the service knows, for example names or e-mail addresses."""
    type_: ProfileEntity = Field(alias="type")
    replacement_strategy: DPIMethodConstant | DPIMethodFabricatedData | None = None


class DPICustomEntity(ABCBaseModel):
    """Something of your own, found with a regular expression."""
    regex: str
    replacement_strategy: DPIMethodConstant


class MaskGroundingInput(ABCBaseModel):
    """enabled=True masks the question before the grounding module searches with it."""
    enabled: bool = False


class MaskingProviderConfig(ABCBaseModel):
    type_: DataMaskingProviderName = Field(DataMaskingProviderName.SAP_DATA_PRIVACY_INTEGRATION, alias="type")
    method: MaskingMethod
    entities: list[DPIStandardEntity | DPICustomEntity]
    allowlist: list[str] | None = None
    mask_grounding_input: MaskGroundingInput | None = None
    mask_file_input_method: MaskFileInputMethod | None = None


class MaskingModuleConfig(ABCBaseModel):
    """providers is the name of today, masking_providers the older one. Use one of them."""
    masking_providers: list[MaskingProviderConfig] | None = None
    providers: list[MaskingProviderConfig] | None = None

    def check(self):
        if bool(self.masking_providers) == bool(self.providers):
            raise ValueError("set exactly one of 'providers' and 'masking_providers'")
