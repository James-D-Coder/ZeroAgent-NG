from __future__ import annotations

from enum import Enum
from typing import Literal, Optional
from pydantic import BaseModel, Field


class DealType(str, Enum):
    RENT = "rent"
    BUY_HOUSE = "buy_house"
    BUY_LAND = "buy_land"
    RENT_TO_FIX = "rent_to_fix"


class ConditionGrade(str, Enum):
    MOVE_IN_READY = "Move-in Ready"
    NEEDS_MINOR_FIX = "Needs Minor Fix"
    SCRAP_FIXER_UPPER = "Scrap / Fixer-Upper"
    RAW_LAND = "Raw Land"


class VerificationTier(str, Enum):
    REGISTRY_VERIFIED = "Registry & Physically Verified"
    AI_PRE_SCREENED = "AI Pre-Screened"
    NEEDS_REVIEW = "Needs Manual Review"
    QUARANTINED = "High Scam Risk — Quarantined"


class TrustFlag(BaseModel):
    severity: Literal["green", "yellow", "red"]
    category: Literal["document", "photo", "pricing", "location", "identity"]
    title: str
    detail: str


class RepairEstimate(BaseModel):
    estimated_cost_ngn: int = 0
    checklist: list[str] = Field(default_factory=list)
    recommended_rent_offset_months: int = 0
    summary: str = ""


class PolicyViolation(BaseModel):
    code: str
    title: str
    detail: str
    action_required: str


class DocumentAudit(BaseModel):
    submitted_doc_types: list[str] = Field(default_factory=list)
    has_real_document_evidence: bool = True
    is_valid_document_image: Optional[bool] = None
    extracted_owner_name: Optional[str] = None
    extracted_location: Optional[str] = None
    extracted_reference_id: Optional[str] = None
    name_matches_landlord: Optional[bool] = None
    location_matches_listing: Optional[bool] = None
    notes: str = ""


class PhotoAudit(BaseModel):
    authentic_appearance: bool = True
    is_valid_real_estate_photo: bool = True
    detected_photo_subject: Optional[str] = None
    is_screenshot_or_downloaded: bool = False
    watermark_or_reused_detected: bool = False
    dispute_or_demolition_sign_detected: bool = False
    matches_claimed_property_type: bool = True
    duplicate_photo_detected: bool = False
    has_walkthrough_video: bool = False
    detected_condition: ConditionGrade = ConditionGrade.MOVE_IN_READY
    notes: str = ""


class PricingAudit(BaseModel):
    asking_price_ngn: int
    benchmark_min_ngn: int
    benchmark_max_ngn: int
    benchmark_median_ngn: int
    variance_percent: float
    estimated_agent_fee_saved_ngn: int
    typical_total_with_agent_ngn: int
    assessment: Literal[
        "Verified Fair Deal",
        "Distress / Below-Market Deal",
        "Scrap / Fixer-Upper Value",
        "Above Market — Coach to Reduce",
        "Suspicious Bait Price",
    ]
    coaching_tip: str


class VerificationReport(BaseModel):
    trust_score: int = Field(ge=0, le=100)
    tier: VerificationTier
    ai_mode: Literal["gemini", "smart-fallback"]
    document_audit: DocumentAudit
    photo_audit: PhotoAudit
    pricing_audit: PricingAudit
    repair_estimate: RepairEstimate
    flood_risk_level: Literal["Low", "Moderate", "High"]
    flood_risk_note: str
    flags: list[TrustFlag] = Field(default_factory=list)
    policy_violations: list[PolicyViolation] = Field(default_factory=list)
    next_verification_step: str


class Listing(BaseModel):
    id: str
    title: str
    description: str
    pidgin_summary: str
    state: str
    lga: str
    neighborhood: str
    deal_type: DealType
    property_type: str
    bedrooms: int = 0
    land_size_sqm: Optional[int] = None
    price_ngn: int
    price_unit: Literal["per_year", "outright"]
    landlord_name: str
    landlord_phone: str
    is_distress_or_scrap: bool = False
    amenities: list[str] = Field(default_factory=list)
    image_urls: list[str] = Field(default_factory=list)
    video_url: Optional[str] = None
    photo_hashes: list[str] = Field(default_factory=list)
    status: Literal["available", "rented_or_sold"] = "available"
    visibility: Literal["public", "landlord_only"] = "public"
    created_at: str
    verification: VerificationReport


class ListingStatusUpdate(BaseModel):
    status: Literal["available", "rented_or_sold"]


class DraftAnalysisRequest(BaseModel):
    raw_input: str = Field(..., min_length=5, description="Pidgin or English voice/text description")
    state: Optional[str] = None
    lga: Optional[str] = None
    neighborhood: Optional[str] = None
    deal_type: Optional[DealType] = None
    asking_price_ngn: Optional[int] = Field(default=None, ge=0)


class DraftAnalysisResponse(BaseModel):
    ai_mode: Literal["gemini", "smart-fallback"]
    suggested_title: str
    clean_description: str
    pidgin_summary: str
    detected_state: str
    detected_lga: str
    detected_neighborhood: str
    detected_deal_type: DealType
    detected_property_type: str
    bedrooms: int
    land_size_sqm: Optional[int] = None
    suggested_price_ngn: int
    price_unit: Literal["per_year", "outright"]
    detected_condition: ConditionGrade
    is_distress_or_scrap: bool
    amenities: list[str]
    agent_fee_saved_ngn: int
    vacancy_coaching_message: str
    repair_estimate: RepairEstimate


class SearchRequest(BaseModel):
    query: str = ""
    state: Optional[str] = None
    deal_type: Optional[DealType] = None
    max_price_ngn: Optional[int] = None
    include_quarantined: bool = False


class SearchResponse(BaseModel):
    ai_mode: Literal["gemini", "smart-fallback"]
    interpreted_intent: str
    applied_filters: dict
    results: list[Listing]


class AgreementRequest(BaseModel):
    listing_id: str
    buyer_or_tenant_name: str = Field(..., min_length=2)
    buyer_or_tenant_phone: str = ""
    proposed_repair_offset_ngn: Optional[int] = 0
    move_in_or_closing_date: Optional[str] = None


class AgreementResponse(BaseModel):
    ai_mode: Literal["gemini", "smart-fallback"]
    agreement_title: str
    english_agreement: str
    pidgin_summary_points: list[str]
    due_diligence_checklist: list[str]
    mandatory_safety_warning: str
