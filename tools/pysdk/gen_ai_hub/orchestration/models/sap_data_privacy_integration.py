from enum import Enum

from .base import JSONSerializable, ser


class MaskingMethod(str, Enum):
    ANONYMIZATION = "anonymization"
    PSEUDONYMIZATION = "pseudonymization"


class ProfileEntity(str, Enum):
    PERSON = "profile-person"
    ORG = "profile-org"
    UNIVERSITY = "profile-university"
    LOCATION = "profile-location"
    EMAIL = "profile-email"
    PHONE = "profile-phone"
    ADDRESS = "profile-address"
    SAP_IDS_INTERNAL = "profile-sapids-internal"
    SAP_IDS_PUBLIC = "profile-sapids-public"
    URL = "profile-url"
    USERNAME_PASSWORD = "profile-username-password"
    NATIONAL_ID = "profile-nationalid"
    IBAN = "profile-iban"
    SSN = "profile-ssn"
    CREDIT_CARD_NUMBER = "profile-credit-card-number"
    PASSPORT = "profile-passport"
    DRIVING_LICENSE = "profile-driverlicense"
    NATIONALITY = "profile-nationality"
    RELIGIOUS_GROUP = "profile-religious-group"
    POLITICAL_GROUP = "profile-political-group"
    PRONOUNS_GENDER = "profile-pronouns-gender"
    GENDER = "profile-gender"
    SEXUAL_ORIENTATION = "profile-sexual-orientation"
    TRADE_UNION = "profile-trade-union"
    SENSITIVE_DATA = "profile-sensitive-data"
    ETHNICITY = "profile-ethnicity"


class SAPDataPrivacyIntegration(JSONSerializable):
    def __init__(self, method, entities, allowlist=None, mask_grounding_input=False):
        self.method, self.entities, self.allowlist, self.mask_grounding_input = method, entities, allowlist or [], mask_grounding_input

    def to_dict(self):
        return {"type": "sap_data_privacy_integration", "method": ser(self.method),
                "entities": [{"type": ser(e)} for e in self.entities], "allowlist": self.allowlist,
                "mask_grounding_input": {"enabled": bool(self.mask_grounding_input)}}
