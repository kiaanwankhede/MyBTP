"""The configuration of a request: one set of modules, or a list of them in the order of preference (fallbacks)."""
from .base import ABCBaseModel
from .content_filtering import FilteringModuleConfig
from .data_masking import MaskingModuleConfig
from .document_grounding import GroundingModuleConfig
from .llm_model_details import LLMModelDetails
from .streaming import GlobalStreamOptions
from .template import PromptTemplatingModuleConfig, Template, by_reference
from .template_ref import TemplateRef
from .translation import TranslationModuleConfig


class ModuleConfig(ABCBaseModel):
    prompt_templating: PromptTemplatingModuleConfig
    grounding: GroundingModuleConfig | None = None
    masking: MaskingModuleConfig | None = None
    filtering: FilteringModuleConfig | None = None
    translation: TranslationModuleConfig | None = None


class OrchestrationConfig(ABCBaseModel):
    modules: ModuleConfig | list[ModuleConfig]
    stream: GlobalStreamOptions | None = None


class CompletionRequestConfigurationReferenceByIdConfigRef(ABCBaseModel):
    """A configuration that is saved in the prompt registry, by its ID."""
    id: str


class CompletionRequestConfigurationReferenceByNameScenarioVersionConfigRef(ABCBaseModel):
    """A saved configuration by scenario, name and version."""
    scenario: str
    name: str
    version: str


class PartialPromptTemplatingModuleConfig(ABCBaseModel):
    """Another prompt, another model, or both."""
    prompt: Template | TemplateRef | None = None
    model: LLMModelDetails | None = None

    def prepare(self, data):
        return by_reference(data)


class PartialModuleConfigs(ABCBaseModel):
    prompt_templating: PartialPromptTemplatingModuleConfig | None = None
    grounding: GroundingModuleConfig | None = None
    masking: MaskingModuleConfig | None = None
    filtering: FilteringModuleConfig | None = None
    translation: TranslationModuleConfig | None = None


class PartialOrchestrationConfig(ABCBaseModel):
    """Only what is different from the saved configuration of config_ref. The rest stays as it is saved."""
    modules: PartialModuleConfigs | None = None
    stream: GlobalStreamOptions | None = None
