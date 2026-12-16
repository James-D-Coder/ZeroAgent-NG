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
    """Create clean, text-free architectural & land SVG illustrations for seeded listings."""
    samples_dir = uploads_dir / "samples"
    samples_dir.mkdir(parents=True, exist_ok=True)

    # (filename, sky_top, sky_bottom, ground, accent, kind)
    cards = [
        ("calabar-scrap.svg", "#e2e8f0", "#cbd5e1", "#94a3b8", "#b45309", "fixer"),
        ("akpabuyo-land.svg", "#ecfdf5", "#d1fae5", "#0b4f3a", "#059669", "land"),
        ("ikorodu-flat.svg", "#f1f5f9", "#e2e8f0", "#0f172a", "#0b4f3a", "apartment"),
        ("epe-land.svg", "#f0fdfa", "#ccfbf1", "#115e59", "#0d9488", "land"),
        ("marian-shared.svg", "#eff6ff", "#dbeafe", "#1e293b", "#0b4f3a", "apartment"),
        ("ajah-scam-demo.svg", "#fef2f2", "#fee2e2", "#7f1d1d", "#b91c1c", "blocked"),
    ]

    for idx, (filename, sky1, sky2, ground, accent, kind) in enumerate(cards):
        svg_path = samples_dir / filename
        grad_id = f"sky_{idx}"
        if kind == "land":
            subject = f"""
  <path d="M0 330 Q 260 285 520 320 T 800 305 L 800 480 L 0 480 Z" fill="{ground}" opacity="0.18"/>
  <path d="M0 365 Q 300 335 560 365 T 800 350 L 800 480 L 0 480 Z" fill="{ground}" opacity="0.32"/>
  <!-- Surveyed plot boundary & beacon pillars -->
  <polygon points="180,355 590,325 690,415 110,435" fill="{accent}" opacity="0.18" stroke="{accent}" stroke-width="3" stroke-dasharray="10 8"/>
  <rect x="172" y="325" width="16" height="34" rx="3" fill="#ffffff" stroke="{ground}" stroke-width="2"/>
  <rect x="582" y="295" width="16" height="34" rx="3" fill="#ffffff" stroke="{ground}" stroke-width="2"/>
  <rect x="680" y="383" width="16" height="34" rx="3" fill="#ffffff" stroke="{ground}" stroke-width="2"/>
  <rect x="104" y="402" width="16" height="34" rx="3" fill="#ffffff" stroke="{ground}" stroke-width="2"/>
  <!-- Subtle palm / foliage silhouettes -->
  <circle cx="655" cy="240" r="46" fill="{accent}" opacity="0.22"/>
  <circle cx="695" cy="260" r="34" fill="{ground}" opacity="0.18"/>
"""
        elif kind == "blocked":
            subject = f"""
  <rect x="0" y="355" width="800" height="125" fill="{ground}" opacity="0.14"/>
  <g transform="translate(260,120)">
    <polygon points="140,10 280,100 0,100" fill="{ground}" opacity="0.35"/>
    <rect x="28" y="100" width="224" height="150" rx="6" fill="#ffffff" stroke="{ground}" stroke-width="2" opacity="0.9"/>
    <line x1="60" y1="130" x2="220" y2="220" stroke="{accent}" stroke-width="10" stroke-linecap="round" opacity="0.8"/>
    <line x1="220" y1="130" x2="60" y2="220" stroke="{accent}" stroke-width="10" stroke-linecap="round" opacity="0.8"/>
  </g>
"""
        else:
            # Clean architectural Nigerian bungalow / apartment elevation
            subject = f"""
  <rect x="0" y="360" width="800" height="120" fill="{ground}" opacity="0.16"/>
  <g transform="translate(210,115)">
    <!-- Main structure -->
    <polygon points="190,8 370,102 10,102" fill="{ground}" opacity="0.92"/>
    <rect x="34" y="102" width="312" height="155" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <!-- Windows & door -->
    <rect x="66" y="136" width="56" height="48" rx="4" fill="{sky2}" stroke="{ground}" stroke-width="1.5"/>
    <rect x="258" y="136" width="56" height="48" rx="4" fill="{sky2}" stroke="{ground}" stroke-width="1.5"/>
    <rect x="162" y="148" width="56" height="109" rx="4" fill="{accent}"/>
    <!-- Porch pillar & roof accent -->
    <rect x="142" y="102" width="96" height="12" fill="{accent}" opacity="0.85"/>
    <rect x="26" y="254" width="328" height="8" rx="4" fill="{ground}" opacity="0.35"/>
  </g>
"""

        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
  <defs>
    <linearGradient id="{grad_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{sky1}"/>
      <stop offset="100%" stop-color="{sky2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="480" fill="url(#{grad_id})"/>
  <circle cx="670" cy="92" r="42" fill="#ffffff" opacity="0.55"/>
  {subject}
</svg>"""
        svg_path.write_text(svg, encoding="utf-8")


def get_seed_listings() -> list[Listing]:
    """Return curated Cross River & Lagos properties showcasing VeriShelter NG capabilities."""
    return [
        Listing(
            id="crs-calabar-001",
            owner_id="demo-seller-001",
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
            image_urls=["/images/listings/calabar-fixer.jpg"],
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
            owner_id="demo-seller-001",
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
            image_urls=["/images/listings/akpabuyo-land.jpg"],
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
            owner_id="demo-seller-001",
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
            image_urls=["/images/listings/ikorodu-flat.jpg"],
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
            owner_id="demo-seller-001",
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
            image_urls=["/images/listings/epe-land.jpg"],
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
            owner_id="demo-seller-001",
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
            image_urls=["/images/listings/marian-flat.jpg"],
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
            id="crs-ikotishie-006",
            owner_id="demo-seller-001",
            title="Direct 3-Bedroom Bungalow (Distress Sale) — Ikot Ishie",
            description=(
                "Solid fenced 3-bedroom detached bungalow on a half-plot in Ikot Ishie, Calabar Municipal. "
                "Clean Deed of Assignment and Registered Survey Plan ready. Owner relocating and selling directly without agents."
            ),
            pidgin_summary="Clean 3-bedroom bungalow for Ikot Ishie Calabar. Fence and gate dey, Deed and Survey ready. Owner wan travel so price sweet, zero agent cut!",
            state="Cross River",
            lga="Calabar Municipal",
            neighborhood="Ikot Ansa / Eight Miles",
            deal_type=DealType.BUY_HOUSE,
            property_type="3-Bedroom Detached Bungalow",
            bedrooms=3,
            price_ngn=11_500_000,
            price_unit="outright",
            landlord_name="Engr. Victor Archibong",
            landlord_phone="+234 803 712 4409",
            is_distress_or_scrap=True,
            amenities=["Fenced & Gated", "Deed of Assignment", "Registered Survey", "Borehole Water"],
            image_urls=["/images/listings/calabar-bungalow.jpg"],
            created_at="2026-12-15T14:20:00+01:00",
            verification=VerificationReport(
                trust_score=90,
                tier=VerificationTier.REGISTRY_VERIFIED,
                ai_mode="smart-fallback",
                document_audit=DocumentAudit(
                    submitted_doc_types=["Deed of Assignment", "Registered Survey Plan", "NIN Slip"],
                    extracted_owner_name="Victor Archibong",
                    extracted_location="Ikot Ishie, Calabar Municipal",
                    extracted_reference_id="CRS/SUR/CM/2021/309",
                    name_matches_landlord=True,
                    location_matches_listing=True,
                    notes="Deed of Assignment and Registered Survey Plan match seller Victor Archibong.",
                ),
                photo_audit=PhotoAudit(
                    authentic_appearance=True,
                    is_valid_real_estate_photo=True,
                    detected_photo_subject="detached residential bungalow with fence and gate",
                    watermark_or_reused_detected=False,
                    dispute_or_demolition_sign_detected=False,
                    matches_claimed_property_type=True,
                    detected_condition=ConditionGrade.MOVE_IN_READY,
                    notes="Clean bungalow exterior matches 3-bedroom detached house description.",
                ),
                pricing_audit=PricingAudit(
                    asking_price_ngn=11_500_000,
                    benchmark_min_ngn=5_500_000,
                    benchmark_max_ngn=18_000_000,
                    benchmark_median_ngn=11_750_000,
                    variance_percent=-2.1,
                    estimated_agent_fee_saved_ngn=2_300_000,
                    typical_total_with_agent_ngn=13_800_000,
                    assessment="Verified Fair Deal",
                    coaching_tip="Direct purchase saves ₦2,300,000 in combined agency & middleman fees.",
                ),
                repair_estimate=RepairEstimate(),
                flood_risk_level="Low",
                flood_risk_note="Generally firm topography; verify proximity to highway expansion setbacks along Murtala Mohammed Hwy.",
                flags=[
                    TrustFlag(severity="green", category="document", title="Deed & Survey Verified", detail="Survey CRS/SUR/CM/2021/309 aligns with seller Victor Archibong."),
                    TrustFlag(severity="green", category="pricing", title="Save ₦2.3M Middleman Fees", detail="Direct owner price avoids 20% agent & legal markup."),
                ],
                next_verification_step="Chart Survey CRS/SUR/CM/2021/309 at Ministry of Lands and execute Deed of Assignment.",
            ),
        ),
        Listing(
            id="los-ajah-scam-999",
            owner_id="demo-seller-001",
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
