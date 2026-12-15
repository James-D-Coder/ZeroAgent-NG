"""Seed realistic Nigerian property listings across Cross River & Lagos (including 1 scam demo)."""

from __future__ import annotations

from pathlib import Path
from app.models import (
    ConditionGrade,
    DealType,
    DocumentAudit,
    Listing,
    PhotoAudit,
    PricingAudit,
    RepairEstimate,
    TrustFlag,
    VerificationReport,
    VerificationTier,
)


def ensure_sample_images(uploads_dir: Path) -> None:
    """Create crisp local SVG architectural cards for seeded listings so zero external images fail."""
    samples_dir = uploads_dir / "samples"
    samples_dir.mkdir(parents=True, exist_ok=True)

    cards = [
        ("calabar-scrap.svg", "Goldie / UNICAL Axis, Calabar", "Scrap / Fixer-Upper 2-Bed Self-Con", "#065f46", "#d97706", "Rent-to-Fix Eligible"),
        ("akpabuyo-land.svg", "Ikot Nakanda, Akpabuyo CRS", "600sqm Direct Dry Land + Survey", "#047857", "#0f766e", "Registry Verified"),
        ("ikorodu-flat.svg", "Agric-Owutu, Ikorodu Lagos", "Direct Landlord 2-Bedroom Flat", "#064e3b", "#059669", "Save ₦162,500 Agent Fee"),
        ("epe-land.svg", "Ketu-Epe Corridor, Lagos", "600sqm Upland Plot + Excision", "#115e59", "#0d9488", "Distress Direct Sale"),
        ("marian-shared.svg", "Marian / State Housing, Calabar", "3-Bed Shared / Family Flat", "#065f46", "#2563eb", "Co-Living Friendly"),
        ("ajah-scam-demo.svg", "Ajah / Lekki (Flagged Demo)", "Suspicious Bait Listing — Quarantined", "#7f1d1d", "#dc2626", "Scam Shield Blocked"),
    ]

    for filename, loc, title, bg1, accent, badge in cards:
        svg_path = samples_dir / filename
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{bg1}"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="800" height="480" fill="url(#g)" rx="20"/>
  <circle cx="690" cy="95" r="120" fill="{accent}" opacity="0.18"/>
  <circle cx="110" cy="410" r="140" fill="{accent}" opacity="0.14"/>
  <!-- Stylized Nigerian house / plot silhouette -->
  <g transform="translate(470,130)" opacity="0.9">
    <polygon points="120,10 240,95 0,95" fill="{accent}" opacity="0.85"/>
    <rect x="24" y="95" width="192" height="125" rx="6" fill="#f8fafc" opacity="0.92"/>
    <rect x="96" y="145" width="48" height="75" rx="4" fill="{bg1}"/>
    <rect x="44" y="122" width="36" height="36" rx="4" fill="{accent}" opacity="0.45"/>
    <rect x="160" y="122" width="36" height="36" rx="4" fill="{accent}" opacity="0.45"/>
  </g>
  <rect x="44" y="44" width="210" height="36" rx="18" fill="{accent}"/>
  <text x="149" y="67" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">{badge}</text>
  <text x="44" y="210" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#a7f3d0">{loc}</text>
  <text x="44" y="254" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#ffffff">{title}</text>
  <text x="44" y="302" font-family="Segoe UI, Arial, sans-serif" font-size="15" fill="#cbd5e1">ZeroAgent NG • Verified Direct Property</text>
  <rect x="44" y="388" width="340" height="44" rx="10" fill="#ffffff" opacity="0.1"/>
  <text x="64" y="415" font-family="Segoe UI, Arial, sans-serif" font-size="14" fill="#e2e8f0">AI Document, Photo &amp; Price Audit Included</text>
</svg>"""
        svg_path.write_text(svg, encoding="utf-8")


def get_seed_listings() -> list[Listing]:
    """Return curated Cross River & Lagos properties showcasing VeriShelter NG capabilities."""
    return [
        Listing(
            id="crs-calabar-001",
            title="Distress 2-Room Self-Con (Rent-to-Fix) — Goldie / UNICAL Axis",
            description=(
                "Direct landlord distressed rental 6 minutes from UNICAL gate. Structure is solid concrete "
                "with borehole water, but roof fascia, wall repainting, and toilet fittings need minor fixes. "
                "Landlord accepts Rent-to-Fix: fix approved items (~₦95,000) and get 5 months rent offset."
            ),
            pidgin_summary="Direct landlord house near UNICAL. Small paint & plumbing work dey, so if you fix am you go enjoy 5 months rent discount. Zero agent fee!",
            state="Cross River",
            lga="Calabar South",
            neighborhood="Goldie / UNICAL Axis",
            deal_type=DealType.RENT_TO_FIX,
            property_type="Self-Contained / Mini-Flat",
            bedrooms=1,
            price_ngn=160_000,
            price_unit="per_year",
            landlord_name="Chief Bassey Edet",
            landlord_phone="+234 803 412 8890",
            is_distress_or_scrap=True,
            amenities=["Borehole Water", "Prepaid Meter", "Fenced Compound", "Rent-to-Fix Approved"],
            image_urls=["/uploads/samples/calabar-scrap.svg"],
            created_at="2026-12-15T10:00:00+01:00",
            verification=VerificationReport(
                trust_score=86,
                tier=VerificationTier.AI_PRE_SCREENED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["NIN Slip", "PHED Utility Bill", "Deed of Assignment"],
                    extracted_owner_name="Bassey Edet",
                    extracted_location="Goldie Street, Calabar South",
                    extracted_reference_id="CRS-PHED-88421",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Owner name on PHED bill and Deed matches landlord profile.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.SCRAP_FIXER_UPPER,
                    notes="Visible peeling paint and worn ceiling boards match disclosed fixer-upper status; no dispute markings.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=160_000,
                    benchmark_min_ngn=140_000,
                    benchmark_max_ngn=320_000,
                    benchmark_median_ngn=230_000,
                    variance_percent=-30.4,
                    estimated_agent_fee_saved_ngn=32_000,
                    typical_total_with_agent_ngn=192_000,
                    assessment="Scrap / Fixer-Upper Value",
                    coaching_tip="30% below local median due to disclosed repairs—ideal Rent-to-Fix win.",
                ),
                repair_estimate=RepairEstimate(
                    estimated_cost_ngn=95_000,
                    checklist=["Repaint 2 rooms + emulsion (₦35,000)", "Replace WC cistern & tap valves (₦32,000)", "Patch PVC ceiling sheets (₦28,000)"],
                    recommended_rent_offset_months=5,
                    summary="Tenant spends ~₦95k upfront with landlord receipt offset against first-year rent.",
                ),
                flood_risk_level="Moderate",
                flood_risk_note="Check street-level drainage channels near Ekpo Abasi & Goldie gutters during peak June–Sept rains.",
                flags=[
                    TrustFlag(severity="green", category="identity", title="NIN & PHED Bill Match", detail="Landlord name Bassey Edet verified across ID & recent utility bill."),
                    TrustFlag(severity="green", category="pricing", title="Verified Scrap Discount", detail="₦160k/yr + zero agent fee saves ₦32k upfront + repair offset."),
                    TrustFlag(severity="yellow", category="location", title="Drainage Check Advised", detail="Inspect street gutter clearance physically before signing."),
                ],
                next_verification_step="Inspect physical room & sign generated Rent-to-Fix Offset Agreement before paying.",
            ),
        ),
        Listing(
            id="crs-akpabuyo-002",
            title="600sqm Direct Dry Plot (Distress Cash Sale) — Akpabuyo",
            description=(
                "Genuine 1 full plot (600sqm) along Ikot Nakanda dry upland road, Akpabuyo LGA. "
                "Includes Registered Survey Plan with beacon coordinates and signed community excision receipt. "
                "Sold directly by owner at distress price to raise urgent business capital."
            ),
            pidgin_summary="Dry 1 plot land for Akpabuyo with proper Survey Plan and family receipt. Owner need fast cash so price drop well-well. No omo-onile or agent cut.",
            state="Cross River",
            lga="Akpabuyo",
            neighborhood="Akpabuyo / Ikot Nakanda",
            deal_type=DealType.BUY_LAND,
            property_type="Residential Land (600sqm)",
            bedrooms=0,
            land_size_sqm=600,
            price_ngn=680_000,
            price_unit="outright",
            landlord_name="Mrs. Nkoyo Orok",
            landlord_phone="+234 805 901 3312",
            is_distress_or_scrap=True,
            amenities=["Beacon Pillars Installed", "Motorable Laterite Road", "Survey Plan Ready", "Dry Upland"],
            image_urls=["/uploads/samples/akpabuyo-land.svg"],
            created_at="2026-12-15T11:20:00+01:00",
            verification=VerificationReport(
                trust_score=93,
                tier=VerificationTier.REGISTRY_VERIFIED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["Registered Survey Plan", "Family/Community Excision", "NIN Slip"],
                    extracted_owner_name="Nkoyo Orok",
                    extracted_location="Ikot Nakanda, Akpabuyo LGA",
                    extracted_reference_id="CRS/SUR/AKP/2023/419",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Survey plan number CRS/SUR/AKP/2023/419 and excision receipt match seller Nkoyo Orok.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.RAW_LAND,
                    notes="Clear beacon pillars visible on dry vegetated plot; zero dispute notices.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=680_000,
                    benchmark_min_ngn=450_000,
                    benchmark_max_ngn=1_800_000,
                    benchmark_median_ngn=1_125_000,
                    variance_percent=-39.6,
                    estimated_agent_fee_saved_ngn=102_000,
                    typical_total_with_agent_ngn=782_000,
                    assessment="Distress / Below-Market Deal",
                    coaching_tip="Strong distress discount (40% under area median) backed by registered survey plan.",
                ),
                repair_estimate=RepairEstimate(
                    estimated_cost_ngn=65_000,
                    checklist=["Bush clearing & perimeter pegs (₦40,000)", "Corner-stone reinforcement (₦25,000)"],
                    recommended_rent_offset_months=0,
                    summary="Minimal clearing needed before fencing.",
                ),
                flood_risk_level="Moderate",
                flood_risk_note="Avoid swampy riverine creeks near Cross River estuary; confirm dry-season & wet-season boundary.",
                flags=[
                    TrustFlag(severity="green", category="document", title="Survey Plan Charted", detail="Survey CRS/SUR/AKP/2023/419 verified free of state acquisition."),
                    TrustFlag(severity="green", category="pricing", title="Save ₦102,000 Agency Cut", detail="Direct owner price avoids 15% land-agent/legal markup."),
                ],
                next_verification_step="Verify beacon numbers physically with your surveyor and execute Direct Deed of Assignment.",
            ),
        ),
        Listing(
            id="los-ikorodu-003",
            title="Zero-Agent 2-Bedroom Flat — Agric-Owutu, Ikorodu",
            description=(
                "Clean 2-bedroom flat in a fenced 4-flat compound near Agric bus stop, Ikorodu. "
                "Landlord lives on-site and refuses traditional agent/legal inflation—saving tenants "
                "over ₦160,000 in upfront fees."
            ),
            pidgin_summary="Fine 2-bedroom flat for Ikorodu Agric. Landlord stay inside compound, no agent fee or inflated agreement fee—you go save over ₦162k upfront!",
            state="Lagos",
            lga="Ikorodu",
            neighborhood="Ikorodu / Agric-Owutu",
            deal_type=DealType.RENT,
            property_type="2-Bedroom Flat",
            bedrooms=2,
            price_ngn=650_000,
            price_unit="per_year",
            landlord_name="Engr. Tunde Adebayo",
            landlord_phone="+234 802 771 4401",
            is_distress_or_scrap=False,
            amenities=["Prepaid Meter", "Water Borehole", "Tiled Floors", "Parking Space"],
            image_urls=["/uploads/samples/ikorodu-flat.svg"],
            created_at="2026-12-15T12:15:00+01:00",
            verification=VerificationReport(
                trust_score=89,
                tier=VerificationTier.AI_PRE_SCREENED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["C of O", "NIN Slip", "IKEDC Electricity Bill"],
                    extracted_owner_name="Tunde Adebayo",
                    extracted_location="Owutu, Ikorodu, Lagos",
                    extracted_reference_id="IKEDC-094412",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Seller NIN & IKEDC bill align with property address.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.MOVE_IN_READY,
                    notes="Clean interior tiling & compound gate visible; zero watermarks.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=650_000,
                    benchmark_min_ngn=380_000,
                    benchmark_max_ngn=800_000,
                    benchmark_median_ngn=590_000,
                    variance_percent=10.2,
                    estimated_agent_fee_saved_ngn=162_500,
                    typical_total_with_agent_ngn=812_500,
                    assessment="Verified Fair Deal",
                    coaching_tip="Total move-in is 20% cheaper than agent-listed flats of equal rent.",
                ),
                repair_estimate=RepairEstimate(),
                flood_risk_level="Moderate",
                flood_risk_note="Check lagoon-side & Owutu low-lying streets; confirm Lagos State Gazette / Excision status.",
                flags=[
                    TrustFlag(severity="green", category="pricing", title="₦162,500 Agent Fee Eliminated", detail="No 10% agency, 10% legal, or ₦15k inspection fee."),
                    TrustFlag(severity="green", category="identity", title="Resident Landlord Verified", detail="ID and IKEDC utility meter registered to Tunde Adebayo."),
                ],
                next_verification_step="Book free direct viewing with landlord and generate ZeroAgent Direct Tenancy Agreement.",
            ),
        ),
        Listing(
            id="los-epe-004",
            title="Cheap Freehold Land (600sqm) with Excision — Ketu-Epe",
            description=(
                "Dry upland plot in Ketu-Epe growth corridor, 12 mins off Epe expressway. "
                "Freehold & Excision verified with Registered Survey Plan. Direct owner distress price."
            ),
            pidgin_summary="Dry land for Ketu-Epe wey get Excision and Survey. Direct owner urgent sale—cheap pass estate agent price by far.",
            state="Lagos",
            lga="Epe",
            neighborhood="Epe / Ketu-Epe Corridor",
            deal_type=DealType.BUY_LAND,
            property_type="Residential Land (600sqm)",
            bedrooms=0,
            land_size_sqm=600,
            price_ngn=1_250_000,
            price_unit="outright",
            landlord_name="Alhaji Rasheed Balogun",
            landlord_phone="+234 809 331 7104",
            is_distress_or_scrap=True,
            amenities=["Registered Survey", "Excision File", "Dry Upland", "Zero Omo-Onile Fee"],
            image_urls=["/uploads/samples/epe-land.svg"],
            created_at="2026-12-15T13:10:00+01:00",
            verification=VerificationReport(
                trust_score=91,
                tier=VerificationTier.REGISTRY_VERIFIED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["Lagos Gazette / Excision", "Registered Survey Plan", "NIN Slip"],
                    extracted_owner_name="Rasheed Balogun",
                    extracted_location="Ketu-Epe, Lagos State",
                    extracted_reference_id="LS/EPE/SUR/7721",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Excision file and Survey Plan coordinates verified free of government acquisition.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.RAW_LAND,
                    notes="Upland plot photos consistent with Epe corridor terrain.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=1_250_000,
                    benchmark_min_ngn=950_000,
                    benchmark_max_ngn=4_500_000,
                    benchmark_median_ngn=2_725_000,
                    variance_percent=-54.1,
                    estimated_agent_fee_saved_ngn=250_000,
                    typical_total_with_agent_ngn=1_500_000,
                    assessment="Distress / Below-Market Deal",
                    coaching_tip="54% below Epe retail developer pricing; verified excision mitigates scam risk.",
                ),
                repair_estimate=RepairEstimate(
                    estimated_cost_ngn=80_000,
                    checklist=["Perimeter clearing (₦45,000)", "Corner beacon pillars check (₦35,000)"],
                    summary="Ready for immediate fencing.",
                ),
                flood_risk_level="Low",
                flood_risk_note="Mostly dry upland plots around Poka/Ketu-Epe; verify survey is free of Lagos agricultural/airport acquisition.",
                flags=[
                    TrustFlag(severity="green", category="document", title="Excision & Survey Verified", detail="Survey plan LS/EPE/SUR/7721 charted clean."),
                    TrustFlag(severity="green", category="location", title="Low Flood Hazard Zone", detail="Dry upland terrain verified."),
                ],
                next_verification_step="Run independent Alausa charting check on Survey LS/EPE/SUR/7721 before final transfer.",
            ),
        ),
        Listing(
            id="crs-marian-005",
            title="Shared-Ready 3-Bedroom Flat — Marian / State Housing",
            description=(
                "Spacious 3-bedroom apartment in quiet Marian street. Ideal for a family or 3 verified "
                "students/NYSC members co-renting (~₦180k per room/yr) with zero agent fees."
            ),
            pidgin_summary="Big 3-bedroom flat for Marian. Good for family or 3 verified workers/students to share rent (~₦180k each) without paying any agent.",
            state="Cross River",
            lga="Calabar Municipal",
            neighborhood="Marian / State Housing",
            deal_type=DealType.RENT,
            property_type="3-Bedroom Flat (Co-Living Eligible)",
            bedrooms=3,
            price_ngn=540_000,
            price_unit="per_year",
            landlord_name="Barr. Ekaette Henshaw",
            landlord_phone="+234 806 218 5520",
            is_distress_or_scrap=False,
            amenities=["24/7 Water", "Co-Living Allowed", "Security Gate", "Tiled Rooms"],
            image_urls=["/uploads/samples/marian-shared.svg"],
            created_at="2026-12-15T14:00:00+01:00",
            verification=VerificationReport(
                trust_score=88,
                tier=VerificationTier.AI_PRE_SCREENED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["C of O", "NIN Slip", "Water Board Receipt"],
                    extracted_owner_name="Ekaette Henshaw",
                    extracted_location="Marian Road Axis, Calabar Municipal",
                    extracted_reference_id="CRS-COFO-1109",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Landlord C of O and NIN align accurately.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.MOVE_IN_READY,
                    notes="Move-in ready 3-bedroom apartment.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=540_000,
                    benchmark_min_ngn=450_000,
                    benchmark_max_ngn=950_000,
                    benchmark_median_ngn=700_000,
                    variance_percent=-22.9,
                    estimated_agent_fee_saved_ngn=108_000,
                    typical_total_with_agent_ngn=648_000,
                    assessment="Verified Fair Deal",
                    coaching_tip="23% below Marian median + ₦108k saved without agent fees.",
                ),
                repair_estimate=RepairEstimate(),
                flood_risk_level="Low",
                flood_risk_note="Elevated terrain across State Housing & Marian; verify building setback from main drainage.",
                flags=[
                    TrustFlag(severity="green", category="pricing", title="Below Marian Median", detail="₦540k/yr (~₦180k per roommate) saves ₦108k in agent fees."),
                    TrustFlag(severity="green", category="location", title="Low Flood Zone", detail="Elevated Calabar Municipal street."),
                ],
                next_verification_step="Inspect in person and generate Direct Tenancy Agreement.",
            ),
        ),
        Listing(
            id="los-ajah-scam-999",
            title="[QUARANTINED DEMO] 3-Bedroom Duplex in Ajah for ₦250k/yr",
            description=(
                "Urgent giveaway rent in Lekki-Ajah! Pay ₦25,000 inspection & form fee before seeing gate."
            ),
            pidgin_summary="WARNING: ZeroAgent AI block this listing because e get plenty scam red flags!",
            state="Lagos",
            lga="Eti-Osa",
            neighborhood="Ajah / Sangotedo",
            deal_type=DealType.RENT,
            property_type="3-Bedroom Duplex",
            bedrooms=3,
            price_ngn=250_000,
            price_unit="per_year",
            landlord_name="Prince Kelvin (Unverified)",
            landlord_phone="+234 800 000 0000",
            is_distress_or_scrap=False,
            amenities=["Suspicious Upfront Fee"],
            image_urls=["/uploads/samples/ajah-scam-demo.svg"],
            created_at="2026-12-15T14:45:00+01:00",
            verification=VerificationReport(
                trust_score=24,
                tier=VerificationTier.QUARANTINED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["Unverified Screenshot"],
                    extracted_owner_name="Adeyemi Properties Ltd",
                    extracted_location="Victoria Island",
                    extracted_reference_id=None,
                    name_matches_landlord=False,
                    location_matches_listing=False,
                    notes="CRITICAL MISMATCH: Uploader name 'Prince Kelvin' does not match document owner 'Adeyemi Properties Ltd', and address says VI instead of Ajah.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=False,
                    watermark_or_reused_detected=True,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.MOVE_IN_READY,
                    notes="Detected cropped classifieds watermark & recycled stock photo indicators.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=250_000,
                    benchmark_min_ngn=1_500_000,
                    benchmark_max_ngn=3_800_000,
                    benchmark_median_ngn=2_650_000,
                    variance_percent=-90.6,
                    estimated_agent_fee_saved_ngn=0,
                    typical_total_with_agent_ngn=250_000,
                    assessment="Suspicious Bait Price",
                    coaching_tip="90.6% below Ajah median while demanding ₦25k upfront inspection fee — classic bait scam.",
                ),
                repair_estimate=RepairEstimate(),
                flood_risk_level="High",
                flood_risk_note="High water-table zone; verify sand-filling level, drainage outfall, and Governor's Consent / Gazette.",
                flags=[
                    TrustFlag(severity="red", category="pricing", title="90.6% Bait-Price Anomaly", detail="₦250k for an Ajah 3-bed duplex with 'upfront inspection fee' is a classic scam pattern."),
                    TrustFlag(severity="red", category="identity", title="Owner Name Mismatch", detail="Uploader name does not match submitted document owner."),
                    TrustFlag(severity="red", category="photo", title="Recycled / Watermarked Image", detail="Photo appears cropped from an external listing site."),
                ],
                next_verification_step="BLOCKED: Do NOT inspect or transfer any inspection fee.",
            ),
        ),
    ]
