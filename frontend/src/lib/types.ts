export type DealType = "rent" | "buy_house" | "buy_land" | "rent_to_fix";

export type ConditionGrade =
  | "Move-in Ready"
  | "Needs Minor Fix"
  | "Scrap / Fixer-Upper"
  | "Raw Land";

export type VerificationTier =
  | "Registry & Physically Verified"
  | "AI Pre-Screened"
  | "Needs Manual Review"
  | "High Scam Risk — Quarantined";

export interface TrustFlag {
  severity: "green" | "yellow" | "red";
  category: "document" | "photo" | "pricing" | "location" | "identity";
  title: string;
  detail: string;
}

export interface RepairEstimate {
  estimated_cost_ngn: number;
  checklist: string[];
  recommended_rent_offset_months: number;
  summary: string;
}

export interface PolicyViolation {
  code: string;
  title: string;
  detail: string;
  action_required: string;
}

export interface DocumentAudit {
  submitted_doc_types: string[];
  has_real_document_evidence?: boolean;
  is_valid_document_image?: boolean | null;
  extracted_owner_name?: string | null;
  extracted_location?: string | null;
  extracted_reference_id?: string | null;
  name_matches_landlord?: boolean | null;
  location_matches_listing?: boolean | null;
  notes: string;
}

export interface PhotoAudit {
  authentic_appearance: boolean;
  is_valid_real_estate_photo?: boolean;
  detected_photo_subject?: string | null;
  is_screenshot_or_downloaded?: boolean;
  watermark_or_reused_detected: boolean;
  dispute_or_demolition_sign_detected: boolean;
  matches_claimed_property_type: boolean;
  duplicate_photo_detected?: boolean;
  has_walkthrough_video?: boolean;
  detected_condition: ConditionGrade;
  notes: string;
}

export interface PricingAudit {
  asking_price_ngn: number;
  benchmark_min_ngn: number;
  benchmark_max_ngn: number;
  benchmark_median_ngn: number;
  variance_percent: number;
  estimated_agent_fee_saved_ngn: number;
  typical_total_with_agent_ngn: number;
  assessment:
    | "Verified Fair Deal"
    | "Distress / Below-Market Deal"
    | "Scrap / Fixer-Upper Value"
    | "Above Market — Coach to Reduce"
    | "Suspicious Bait Price";
  coaching_tip: string;
}

export interface VerificationReport {
  trust_score: number;
  tier: VerificationTier;
  ai_mode: "gemini" | "smart-fallback";
  document_audit: DocumentAudit;
  photo_audit: PhotoAudit;
  pricing_audit: PricingAudit;
  repair_estimate: RepairEstimate;
  flood_risk_level: "Low" | "Moderate" | "High";
  flood_risk_note: string;
  flags: TrustFlag[];
  policy_violations?: PolicyViolation[];
  next_verification_step: string;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  pidgin_summary: string;
  state: string;
  lga: string;
  neighborhood: string;
  deal_type: DealType;
  property_type: string;
  bedrooms: number;
  land_size_sqm?: number | null;
  price_ngn: number;
  price_unit: "per_year" | "outright";
  landlord_name: string;
  landlord_phone: string;
  is_distress_or_scrap: boolean;
  amenities: string[];
  image_urls: string[];
  video_url?: string | null;
  owner_id?: string | null;
  challenge_code?: string | null;
  bank_name?: string | null;
  bank_account_holder?: string | null;
  bank_account_last4?: string | null;
  fraud_report_count?: number;
  status?: "available" | "rented_or_sold";
  closed_at?: string | null;
  visibility?: "public" | "landlord_only";
  created_at: string;
  verification: VerificationReport;
}

export interface SellerProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
  account_status?: "active" | "suspended_review" | "banned_fraud";
  banned_reason?: string | null;
  banned_at?: string | null;
  bank_name?: string | null;
  bank_account_holder?: string | null;
  bank_account_last4?: string | null;
  has_kyc_anchor?: boolean;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  seller: SellerProfile;
}

export interface BuyerProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  email_verified: boolean;
  created_at: string;
}

export interface BuyerAuthResponse {
  access_token: string;
  token_type: "bearer";
  buyer: BuyerProfile;
}

export type FraudReasonCode =
  | "UPFRONT_INSPECTION_FEE"
  | "WRONG_PROPERTY_IMPERSONATION"
  | "BANK_NAME_MISMATCH"
  | "STOLEN_PHOTOS"
  | "OTHER_SCAM";

export interface FraudReportRecord {
  id: string;
  listing_id: string;
  seller_id: string;
  listing_title: string;
  reason_code: FraudReasonCode;
  details: string;
  reporter_name: string;
  reporter_email: string;
  created_at: string;
}

export interface AdminFraudQueuePayload {
  reports: FraudReportRecord[];
  flagged_listings: Listing[];
  sellers: Record<string, SellerProfile>;
  blacklist_count: number;
  blacklist_entries: Array<{
    id: string;
    kind: string;
    value_hash: string;
    seller_id?: string | null;
    reason: string;
    created_at: string;
  }>;
}

export interface DraftAnalysisResponse {
  ai_mode: "gemini" | "smart-fallback";
  suggested_title: string;
  clean_description: string;
  pidgin_summary: string;
  detected_state: string;
  detected_lga: string;
  detected_neighborhood: string;
  detected_deal_type: DealType;
  detected_property_type: string;
  bedrooms: number;
  land_size_sqm?: number | null;
  suggested_price_ngn: number;
  price_unit: "per_year" | "outright";
  detected_condition: ConditionGrade;
  is_distress_or_scrap: boolean;
  amenities: string[];
  agent_fee_saved_ngn: number;
  vacancy_coaching_message: string;
  repair_estimate: RepairEstimate;
}

export interface SearchResponse {
  ai_mode: "gemini" | "smart-fallback";
  interpreted_intent: string;
  applied_filters: Record<string, unknown>;
  results: Listing[];
}

export interface AgreementResponse {
  ai_mode: "gemini" | "smart-fallback";
  agreement_title: string;
  english_agreement: string;
  pidgin_summary_points: string[];
  due_diligence_checklist: string[];
  mandatory_safety_warning: string;
}

export interface AreaBenchmark {
  state: string;
  lga: string;
  neighborhood: string;
  rent_selfcon_range: [number, number];
  rent_2bed_range: [number, number];
  buy_house_range: [number, number];
  land_plot_range: [number, number];
  typical_agent_legal_pct: number;
  flood_risk: string;
  flood_note: string;
  valid_doc_types: string[];
}

export interface BenchmarksPayload {
  areas: AreaBenchmark[];
  impact: {
    verified_or_prescreened_count: number;
    scams_quarantined_count: number;
    total_agent_fees_saved_ngn: number;
    states_covered: string[];
    available_states?: string[];
  };
}

export interface HealthPayload {
  status: string;
  service: string;
  gemini_configured: boolean;
  ai_mode: "gemini" | "smart-fallback";
  model: string;
  total_listings: number;
}
