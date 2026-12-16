"""Core AI Trust, Verification, Pidgin Parsing, Pricing Coach & Agreement Engine."""

from __future__ import annotations

import io
import json
import logging
import os
import re
from typing import Any, Callable, Optional

from PIL import Image

from app.data.nigeria_benchmarks import AreaBenchmark, find_benchmark, get_price_range
from app.models import (
    AgreementRequest,
    AgreementResponse,
    ConditionGrade,
    DealType,
    DocumentAudit,
    DraftAnalysisRequest,
    DraftAnalysisResponse,
    Listing,
    PhotoAudit,
    PolicyViolation,
    PricingAudit,
    RepairEstimate,
    TrustFlag,
    VerificationReport,
    VerificationTier,
)

logger = logging.getLogger("zeroagent.ai")

try:
    from google import genai
    from google.genai import types
except Exception:  # pragma: no cover
    genai = None  # type: ignore[assignment]
    types = None  # type: ignore[assignment]


class VeriShelterAI:
    """Orchestrates Gemini multimodal intelligence with deterministic Nigerian real-estate guardrails."""

    def __init__(self) -> None:
        self.model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    def _get_client(self):
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or genai is None:
            return None
        try:
            return genai.Client(api_key=api_key)
        except Exception as exc:
            logger.warning("Gemini client init failed: %s", exc)
            return None

    def is_gemini_configured(self) -> bool:
        return bool(os.getenv("GEMINI_API_KEY", "").strip()) and genai is not None

    def _validate_image_bytes(self, content: bytes) -> tuple[bool, str]:
        """Verify image bytes are valid and large enough for visual inspection."""
        try:
            with Image.open(io.BytesIO(content)) as img:
                img.verify()
            with Image.open(io.BytesIO(content)) as img2:
                w, h = img2.size
            if min(w, h) < 150:
                return False, f"Image resolution ({w}x{h}) is too small for reliable verification."
            return True, ""
        except Exception:
            return False, "Uploaded file is corrupted or not a valid image."

    def _call_gemini_json(
        self,
        prompt: str,
        labeled_images: Optional[list[tuple[str, bytes, str]]] = None,
    ) -> Optional[dict[str, Any]]:
        client = self._get_client()
        if client is None or types is None:
            return None
        try:
            parts: list[Any] = [prompt]
            if labeled_images:
                for label, img_bytes, mime in labeled_images:
                    if img_bytes:
                        parts.append(label)
                        parts.append(types.Part.from_bytes(data=img_bytes, mime_type=mime or "image/jpeg"))

            response = client.models.generate_content(
                model=self.model,
                contents=parts,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            text = (response.text or "").strip()
            if not text:
                return None
            return json.loads(text)
        except Exception as exc:
            logger.warning("Gemini call failed, falling back gracefully: %s", exc)
            return None

    # ------------------------------------------------------------------
    # 1. SNAP & PIDGIN VOICE/TEXT -> STRUCTURED DRAFT + PRICING COACH
    # ------------------------------------------------------------------
    def analyze_draft(self, req: DraftAnalysisRequest) -> DraftAnalysisResponse:
        raw = req.raw_input.strip()
        lower = raw.lower()

        benchmark = find_benchmark(
            req.state or "",
            req.lga or "",
            f"{req.neighborhood or ''} {raw}",
        )

        # Try Gemini first for rich Pidgin/English extraction
        gemini_prompt = f"""
You are ZeroAgent NG's Nigerian Real Estate AI Intake Engine (Cross River, Lagos & Nationwide).
Convert this landlord's raw Pidgin or English voice/text note into a clean structured property draft.
Raw note: {json.dumps(raw)}
Optional hints: state={req.state}, lga={req.lga}, neighborhood={req.neighborhood}, deal_type={req.deal_type}, price={req.asking_price_ngn}
Area benchmark reference: {benchmark['state']} / {benchmark['lga']} / {benchmark['neighborhood']}

Return strict JSON with keys:
- suggested_title (string, concise & trustworthy)
- clean_description (string, clear English)
- pidgin_summary (string, 1-2 friendly Nigerian Pidgin sentences)
- detected_state (string)
- detected_lga (string)
- detected_neighborhood (string)
- detected_deal_type (one of: "rent", "buy_house", "buy_land", "rent_to_fix")
- detected_property_type (string, e.g. "Self-Contained", "2-Bedroom Flat", "Residential Land (600sqm)")
- bedrooms (integer, 0 for land)
- land_size_sqm (integer or null)
- suggested_price_ngn (integer, realistic direct price in Naira without agent fee)
- price_unit ("per_year" or "outright")
- detected_condition (one of: "Move-in Ready", "Needs Minor Fix", "Scrap / Fixer-Upper", "Raw Land")
- is_distress_or_scrap (boolean)
- amenities (list of short strings)
- repair_cost_ngn (integer, 0 if move-in ready)
- repair_checklist (list of short strings with rough Naira estimates)
- recommended_rent_offset_months (integer, 0 if not rent_to_fix)
- vacancy_coaching_message (string, explain in helpful Nigerian tone how zero agent fee + fair/distress pricing beats months of empty vacancy)
"""
        ai_data = self._call_gemini_json(gemini_prompt)

        if ai_data:
            try:
                deal_val = ai_data.get("detected_deal_type", "rent")
                if deal_val not in {"rent", "buy_house", "buy_land", "rent_to_fix"}:
                    deal_val = "rent"
                deal_type = req.deal_type or DealType(deal_val)

                cond_val = ai_data.get("detected_condition", "Move-in Ready")
                valid_conds = {c.value: c for c in ConditionGrade}
                cond = valid_conds.get(cond_val, ConditionGrade.MOVE_IN_READY)

                price_ngn = req.asking_price_ngn or int(ai_data.get("suggested_price_ngn") or 250_000)
                price_unit = "outright" if deal_type in {DealType.BUY_HOUSE, DealType.BUY_LAND} else "per_year"
                agent_saved = int(price_ngn * benchmark["typical_agent_legal_pct"])

                return DraftAnalysisResponse(
                    ai_mode="gemini",
                    suggested_title=str(ai_data.get("suggested_title") or "Direct Landlord Property"),
                    clean_description=str(ai_data.get("clean_description") or raw),
                    pidgin_summary=str(ai_data.get("pidgin_summary") or raw),
                    detected_state=req.state or str(ai_data.get("detected_state") or benchmark["state"]),
                    detected_lga=req.lga or str(ai_data.get("detected_lga") or benchmark["lga"]),
                    detected_neighborhood=req.neighborhood or str(ai_data.get("detected_neighborhood") or benchmark["neighborhood"]),
                    detected_deal_type=deal_type,
                    detected_property_type=str(ai_data.get("detected_property_type") or "Self-Contained"),
                    bedrooms=int(ai_data.get("bedrooms") or 0),
                    land_size_sqm=ai_data.get("land_size_sqm"),
                    suggested_price_ngn=price_ngn,
                    price_unit=price_unit,
                    detected_condition=cond,
                    is_distress_or_scrap=bool(ai_data.get("is_distress_or_scrap")),
                    amenities=[str(a) for a in (ai_data.get("amenities") or [])][:6],
                    agent_fee_saved_ngn=agent_saved,
                    vacancy_coaching_message=str(
                        ai_data.get("vacancy_coaching_message")
                        or f"Listing direct saves buyers/tenants ₦{agent_saved:,} in agent & legal fees, helping your property close 3x faster."
                    ),
                    repair_estimate=RepairEstimate(
                        estimated_cost_ngn=int(ai_data.get("repair_cost_ngn") or 0),
                        checklist=[str(x) for x in (ai_data.get("repair_checklist") or [])],
                        recommended_rent_offset_months=int(ai_data.get("recommended_rent_offset_months") or 0),
                        summary="Estimated from landlord disclosure & local material costs.",
                    ),
                )
            except Exception as exc:
                logger.warning("Gemini draft schema parse fallback: %s", exc)

        # Deterministic Nigerian Pidgin/English Smart Fallback
        return self._fallback_analyze_draft(req, benchmark, lower)

    def _fallback_analyze_draft(
        self, req: DraftAnalysisRequest, benchmark: AreaBenchmark, lower: str
    ) -> DraftAnalysisResponse:
        is_land = any(k in lower for k in ["land", "plot", "acre", "sqm", "hectare", "survey"])
        is_scrap = any(k in lower for k in ["scrap", "fixer", "repair", "uncompleted", "distress", "leak", "paint", "roof", "cheap", "urgent"])
        is_buy_house = any(k in lower for k in ["sell house", "selling house", "for sale", "buy house", "bungalow sale", "duplex sale"])

        if req.deal_type:
            deal_type = req.deal_type
        elif is_land:
            deal_type = DealType.BUY_LAND
        elif is_buy_house:
            deal_type = DealType.BUY_HOUSE
        elif is_scrap and not is_land:
            deal_type = DealType.RENT_TO_FIX
        else:
            deal_type = DealType.RENT

        bedrooms = 0 if is_land else (3 if "3 bed" in lower or "3-bed" in lower else 2 if "2 bed" in lower or "2-bed" in lower else 1)

        extracted_price = req.asking_price_ngn
        if not extracted_price:
            m_match = re.search(r"(\d+(?:\.\d+)?)\s*(m|million)\b", lower)
            k_match = re.search(r"(\d+(?:,\d{3})*|\d+)\s*k\b", lower)
            num_match = re.search(r"₦?\s*(\d{3,9})", lower.replace(",", ""))
            if m_match:
                extracted_price = int(float(m_match.group(1)) * 1_000_000)
            elif k_match:
                extracted_price = int(k_match.group(1).replace(",", "")) * 1_000
            elif num_match:
                extracted_price = int(num_match.group(1))

        b_min, b_max = get_price_range(benchmark, deal_type.value, bedrooms)
        if not extracted_price:
            extracted_price = b_min if is_scrap else int((b_min + b_max) / 2)

        cond = (
            ConditionGrade.RAW_LAND
            if deal_type == DealType.BUY_LAND
            else ConditionGrade.SCRAP_FIXER_UPPER
            if is_scrap
            else ConditionGrade.MOVE_IN_READY
        )

        prop_type = (
            "Residential Land (600sqm)"
            if deal_type == DealType.BUY_LAND
            else "Self-Contained / Mini-Flat"
            if bedrooms == 1
            else f"{bedrooms}-Bedroom Apartment"
        )

        amenities = []
        for kw, label in [
            ("borehole", "Borehole Water"),
            ("water", "Running Water"),
            ("light", "Steady Power / Meter"),
            ("prepaid", "Prepaid Meter"),
            ("fence", "Fenced Compound"),
            ("survey", "Survey Plan Ready"),
            ("excision", "Excision / Gazette"),
            ("c of o", "C of O"),
            ("deed", "Deed of Assignment"),
        ]:
            if kw in lower and label not in amenities:
                amenities.append(label)
        if not amenities:
            amenities = ["Direct Landlord Contact", "Zero Agent Fee"]

        repair_est = RepairEstimate()
        if cond == ConditionGrade.SCRAP_FIXER_UPPER:
            repair_est = RepairEstimate(
                estimated_cost_ngn=85_000,
                checklist=["Basic interior repainting (₦35,000)", "Plumbing & tap replacement (₦25,000)", "Electrical & ceiling patch (₦25,000)"],
                recommended_rent_offset_months=4,
                summary="Allowing the tenant to fix these items for a 4-month rent offset turns a scrap/empty unit into steady income.",
            )

        agent_saved = int(extracted_price * benchmark["typical_agent_legal_pct"])
        price_unit = "outright" if deal_type in {DealType.BUY_HOUSE, DealType.BUY_LAND} else "per_year"

        return DraftAnalysisResponse(
            ai_mode="smart-fallback",
            suggested_title=f"{'Distress ' if is_scrap else 'Direct '}{prop_type} — {benchmark['neighborhood']}",
            clean_description=(
                f"Direct owner listing in {benchmark['neighborhood']}, {benchmark['lga']} ({benchmark['state']}). "
                f"Original landlord details: {req.raw_input.strip()}"
            ),
            pidgin_summary=(
                f"Direct landlord {prop_type.lower()} for {benchmark['neighborhood']}. "
                f"Zero agent fee—you go save ₦{agent_saved:,} upfront!"
            ),
            detected_state=req.state or benchmark["state"],
            detected_lga=req.lga or benchmark["lga"],
            detected_neighborhood=req.neighborhood or benchmark["neighborhood"],
            detected_deal_type=deal_type,
            detected_property_type=prop_type,
            bedrooms=bedrooms,
            land_size_sqm=600 if deal_type == DealType.BUY_LAND else None,
            suggested_price_ngn=extracted_price,
            price_unit=price_unit,
            detected_condition=cond,
            is_distress_or_scrap=is_scrap,
            amenities=amenities,
            agent_fee_saved_ngn=agent_saved,
            vacancy_coaching_message=(
                f"Without 20% agent/legal fees, tenants/buyers save ₦{agent_saved:,} upfront. "
                f"Benchmark for {benchmark['neighborhood']} is ₦{b_min:,}–₦{b_max:,}; pricing near the lower half cuts vacancy time drastically."
            ),
            repair_estimate=repair_est,
        )

    # ------------------------------------------------------------------
    # 2. 2-TIER AI VERIFICATION & TRUST SCORER (STRICT GATE 0 + POLICY)
    # ------------------------------------------------------------------
    def verify_listing(
        self,
        *,
        title: str,
        description: str,
        state: str,
        lga: str,
        neighborhood: str,
        deal_type: DealType,
        property_type: str,
        bedrooms: int,
        price_ngn: int,
        landlord_name: str,
        submitted_doc_types: list[str],
        document_text_or_notes: str,
        is_distress_or_scrap: bool,
        property_images: list[tuple[bytes, str]],
        doc_images: list[tuple[bytes, str]],
        duplicate_photo_title: Optional[str] = None,
        has_walkthrough_video: bool = False,
        bank_account_holder: str = "",
        challenge_code: str = "",
        on_progress: Optional[Callable[[str, str, int], None]] = None,
    ) -> tuple[VerificationReport, str]:
        benchmark = find_benchmark(state, lga, neighborhood)
        b_min, b_max = get_price_range(benchmark, deal_type.value, bedrooms)
        b_median = int((b_min + b_max) / 2)
        variance_pct = round(((price_ngn - b_median) / max(b_median, 1)) * 100, 1)
        agent_saved = int(price_ngn * benchmark["typical_agent_legal_pct"])

        has_real_doc_evidence = bool(doc_images) or bool(document_text_or_notes.strip())
        ai_mode: str = "smart-fallback"
        doc_audit = DocumentAudit(
            submitted_doc_types=submitted_doc_types,
            has_real_document_evidence=has_real_doc_evidence,
        )
        photo_audit = PhotoAudit(
            detected_condition=(
                ConditionGrade.RAW_LAND
                if deal_type == DealType.BUY_LAND
                else ConditionGrade.SCRAP_FIXER_UPPER
                if is_distress_or_scrap
                else ConditionGrade.MOVE_IN_READY
            ),
            duplicate_photo_detected=bool(duplicate_photo_title),
            has_walkthrough_video=has_walkthrough_video,
        )
        repair_estimate = RepairEstimate()
        policy_violations: list[PolicyViolation] = []

        # Layer 1: Validate uploaded property image integrity with Pillow
        invalid_image_reason = ""
        valid_prop_images: list[tuple[bytes, str]] = []
        for raw_bytes, mime in (property_images or [])[:2]:
            ok, reason = self._validate_image_bytes(raw_bytes)
            if ok:
                valid_prop_images.append((raw_bytes, mime))
            else:
                invalid_image_reason = reason

        labeled_images: list[tuple[str, bytes, str]] = []
        for i, (raw_bytes, mime) in enumerate(valid_prop_images, start=1):
            labeled_images.append((f"[PROPERTY PHOTO {i} — Audit whether this is genuinely a real-estate property/land matching '{deal_type.value}' / '{property_type}']", raw_bytes, mime))
        for j, (raw_bytes, mime) in enumerate((doc_images or [])[:1], start=1):
            labeled_images.append((f"[OWNERSHIP / ID DOCUMENT {j} — Audit whether this is a valid ID, utility bill, Survey Plan, Deed, or C of O]", raw_bytes, mime))

        gemini_prompt = f"""
You are ZeroAgent NG's Strict Anti-Scam & Real-Estate Verification Auditor for Nigeria.
Evaluate ONLY the provided labeled images and listing text. Be strict: NEVER approve unrelated objects (selfies, people, shoes, food, laptops, cars, memes, random walls/screens) as property photos.

Listing Context:
- Title: {title}
- Description: {description}
- Location: {neighborhood}, {lga}, {state}
- Deal Type: {deal_type.value} ({property_type}, {bedrooms} bedrooms)
- Asking Price: ₦{price_ngn:,} (Local area benchmark range: ₦{b_min:,} - ₦{b_max:,})
- Landlord Name Claimed: {landlord_name}
- Claimed Document Types: {submitted_doc_types}
- Document Notes / Text Provided: {document_text_or_notes}
- Property Photos Attached Count: {len(valid_prop_images)}
- Document Scans Attached Count: {len(doc_images or [])}
- Disclosed Distress/Scrap: {is_distress_or_scrap}

Return strict JSON:
- is_valid_real_estate_photo (boolean: true ONLY if PROPERTY PHOTO clearly shows a residential building, room, uncompleted structure, or land plot; false for unrelated objects, portraits, or when invalid)
- detected_photo_subject (string: concise description of what is literally visible in PROPERTY PHOTO, e.g. "human selfie", "sneaker", "2-bedroom bungalow exterior", "cleared land plot")
- is_screenshot_or_downloaded (boolean: true if image shows phone status bar, browser UI, watermark, or ad text overlay)
- matches_claimed_property_type (boolean: true ONLY if PROPERTY PHOTO visually matches '{deal_type.value}' and '{property_type}')
- watermark_or_reused_detected (boolean)
- dispute_or_demolition_sign_detected (boolean, true if walls show "NOT FOR SALE", "IN DISPUTE", or "X" demolition marks)
- authentic_appearance (boolean)
- detected_condition (one of: "Move-in Ready", "Needs Minor Fix", "Scrap / Fixer-Upper", "Raw Land")
- photo_notes (string)
- is_valid_document_image (boolean or null if Document Scans Attached Count is 0: true ONLY if DOCUMENT image is genuinely an ID card/NIN, utility bill, Survey Plan, Deed, or title paper)
- extracted_owner_name (string or null from doc scan or doc text)
- extracted_location (string or null from doc scan or doc text)
- extracted_reference_id (string or null, e.g. survey/C of O/meter number)
- name_matches_landlord (boolean or null if no real document evidence provided)
- location_matches_listing (boolean or null)
- doc_notes (string)
- repair_cost_ngn (integer)
- repair_checklist (list of short strings)
"""
        if on_progress:
            on_progress(
                "photos",
                f"Auditing {len(valid_prop_images) or 'property'} image(s) with Vision AI (authenticity & wall warnings)...",
                52,
            )
        ai_audit = self._call_gemini_json(gemini_prompt, labeled_images=labeled_images)

        if ai_audit:
            ai_mode = "gemini"
            doc_audit.is_valid_document_image = ai_audit.get("is_valid_document_image")
            doc_audit.extracted_owner_name = ai_audit.get("extracted_owner_name")
            doc_audit.extracted_location = ai_audit.get("extracted_location")
            doc_audit.extracted_reference_id = ai_audit.get("extracted_reference_id")
            doc_audit.name_matches_landlord = ai_audit.get("name_matches_landlord")
            doc_audit.location_matches_listing = ai_audit.get("location_matches_listing")
            doc_audit.notes = str(ai_audit.get("doc_notes") or "Audited with Gemini multimodal document & photo analysis.")

            photo_audit.is_valid_real_estate_photo = bool(ai_audit.get("is_valid_real_estate_photo", True))
            photo_audit.detected_photo_subject = str(ai_audit.get("detected_photo_subject") or "") or None
            photo_audit.is_screenshot_or_downloaded = bool(ai_audit.get("is_screenshot_or_downloaded", False))
            photo_audit.authentic_appearance = bool(ai_audit.get("authentic_appearance", True))
            photo_audit.watermark_or_reused_detected = bool(ai_audit.get("watermark_or_reused_detected", False))
            photo_audit.dispute_or_demolition_sign_detected = bool(ai_audit.get("dispute_or_demolition_sign_detected", False))
            photo_audit.matches_claimed_property_type = bool(ai_audit.get("matches_claimed_property_type", True))
            photo_audit.has_walkthrough_video = has_walkthrough_video
            valid_conds = {c.value: c for c in ConditionGrade}
            photo_audit.detected_condition = valid_conds.get(
                str(ai_audit.get("detected_condition", "")), photo_audit.detected_condition
            )
            photo_audit.notes = str(ai_audit.get("photo_notes") or "Property photos scanned for subject, authenticity, and dispute marks.")

            repair_cost = int(ai_audit.get("repair_cost_ngn") or 0)
            checklist = [str(x) for x in (ai_audit.get("repair_checklist") or [])]
            if repair_cost > 0 or checklist:
                repair_estimate = RepairEstimate(
                    estimated_cost_ngn=repair_cost,
                    checklist=checklist,
                    recommended_rent_offset_months=4 if deal_type == DealType.RENT_TO_FIX else 0,
                    summary="AI repair inspection estimate from photos & disclosures.",
                )
        else:
            doc_audit, photo_audit, repair_estimate = self._fallback_audit(
                landlord_name=landlord_name,
                state=state,
                lga=lga,
                neighborhood=neighborhood,
                description=description,
                deal_type=deal_type,
                submitted_doc_types=submitted_doc_types,
                document_text_or_notes=document_text_or_notes,
                is_distress_or_scrap=is_distress_or_scrap,
                has_uploaded_photos=bool(valid_prop_images),
                has_doc_images=bool(doc_images),
            )
            photo_audit.duplicate_photo_detected = bool(duplicate_photo_title)

        photo_audit.has_walkthrough_video = has_walkthrough_video

        # Deterministic Trust Score & Policy Violation Computation
        score = 55
        flags: list[TrustFlag] = []

        # Layer 1 / Gate 0: Corrupt or missing property image checks
        if invalid_image_reason:
            score -= 40
            flags.append(
                TrustFlag(
                    severity="red",
                    category="photo",
                    title="Invalid / Corrupted Photo File",
                    detail=invalid_image_reason,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-01_NON_PROPERTY_PHOTO",
                    title="Invalid or Low-Resolution Photo",
                    detail=invalid_image_reason,
                    action_required="Upload clear, full-resolution property photos (at least 150x150px).",
                )
            )

        # Layer 2: Gate 0 Real-Estate Subject Enforcement
        if valid_prop_images and ai_mode == "gemini":
            if not photo_audit.is_valid_real_estate_photo or not photo_audit.matches_claimed_property_type:
                detected = photo_audit.detected_photo_subject or "unrelated non-property subject"
                score -= 45
                msg = (
                    f"Uploaded photo appears to show '{detected}', which does not match a valid {property_type} ({deal_type.value})."
                )
                flags.append(
                    TrustFlag(
                        severity="red",
                        category="photo",
                        title="Non-Property Photo Rejected by AI Vision",
                        detail=msg,
                    )
                )
                policy_violations.append(
                    PolicyViolation(
                        code="POL-01_NON_PROPERTY_PHOTO",
                        title="Photo Does Not Match Claimed Property",
                        detail=msg,
                        action_required=f"Replace photo with clear daylight photos of the actual {property_type}.",
                    )
                )

        # Layer 4: Zero-Cheat Fallback Policy when real photos uploaded without Gemini
        vision_unverified_real_photo = bool(valid_prop_images) and ai_mode != "gemini"
        if vision_unverified_real_photo:
            flags.append(
                TrustFlag(
                    severity="yellow",
                    category="photo",
                    title="Vision Audit Pending API Check",
                    detail="Uploaded photos could not be inspected by Vision AI right now; held privately for review.",
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-01_NON_PROPERTY_PHOTO",
                    title="Automated Vision Check Unavailable",
                    detail="Uploaded property photos require live Gemini Vision verification before public listing.",
                    action_required="Ensure GEMINI_API_KEY is active and click 'Fix & Re-Verify'.",
                )
            )

        # Watermark / Screenshot / Duplicate Photo Checks
        if photo_audit.is_screenshot_or_downloaded or photo_audit.watermark_or_reused_detected or not photo_audit.authentic_appearance:
            score -= 30
            flags.append(
                TrustFlag(
                    severity="red",
                    category="photo",
                    title="Screenshot or Watermarked Image Detected",
                    detail=photo_audit.notes or "Image shows watermark, browser bar, or external screenshot cues.",
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-02_SCREENSHOT_OR_WATERMARK",
                    title="Screenshot / Watermarked Photo Prohibited",
                    detail=photo_audit.notes or "Uploaded photo appears cropped or taken from an external site.",
                    action_required="Take fresh camera photos on-site without watermarks or screenshots.",
                )
            )
        elif duplicate_photo_title:
            score -= 35
            msg = f"This exact photo already exists on another listing ('{duplicate_photo_title}')."
            flags.append(
                TrustFlag(
                    severity="red",
                    category="photo",
                    title="Duplicate / Recycled Photo Detected",
                    detail=msg,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-02_SCREENSHOT_OR_WATERMARK",
                    title="Duplicate Photo Across Listings",
                    detail=msg,
                    action_required="Upload original photos taken directly at this property.",
                )
            )
        elif photo_audit.is_valid_real_estate_photo and photo_audit.matches_claimed_property_type and not invalid_image_reason:
            score += 8

        if has_walkthrough_video:
            score += 6
            code_note = f" (Proof Code {challenge_code.strip()})" if challenge_code.strip() else ""
            if challenge_code.strip():
                score += 2
                photo_audit.notes = (
                    f"{photo_audit.notes} · Walkthrough proof code {challenge_code.strip()} attached.".strip(" ·")
                )
            flags.append(
                TrustFlag(
                    severity="green",
                    category="photo",
                    title=f"Walkthrough Video Verified (≥10s){code_note}",
                    detail="Seller provided a property walkthrough video for buyers to inspect before visiting.",
                )
            )

        if photo_audit.dispute_or_demolition_sign_detected:
            score -= 35
            flags.append(
                TrustFlag(
                    severity="red",
                    category="photo",
                    title="Wall Dispute / Demolition Marking Flagged",
                    detail="Detected 'NOT FOR SALE / DISPUTE' or structural warning markings on property.",
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-05_BAIT_PRICE_OR_DISPUTE",
                    title="Property Dispute or Demolition Marking Visible",
                    detail="Exterior wall/fence shows dispute or demolition warning text.",
                    action_required="Resolve physical dispute/court caveat before listing publicly.",
                )
            )

        # Layer 3: Anti-Checkbox-Gaming Document Verification
        if on_progress:
            on_progress(
                "documents",
                "Checking ownership documents, OCR match & payout bank holder lock...",
                76,
            )
        if not has_real_doc_evidence:
            score -= 15
            msg = "No ownership document scan or reference ID was provided—checkboxes alone cannot verify ownership."
            flags.append(
                TrustFlag(
                    severity="yellow",
                    category="document",
                    title="Real Ownership Proof Missing",
                    detail=msg,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-03_DOC_OR_IDENTITY_MISMATCH",
                    title="Missing Document Scan or Reference Proof",
                    detail=msg,
                    action_required="Upload a clear photo of your NIN, PHED/IKEDC bill, Survey Plan, Deed, or C of O.",
                )
            )
        else:
            if doc_audit.is_valid_document_image is False:
                score -= 25
                msg = "Uploaded document file does not appear to be an ID, utility bill, Survey Plan, Deed, or C of O."
                flags.append(
                    TrustFlag(
                        severity="red",
                        category="document",
                        title="Invalid Document Image",
                        detail=msg,
                    )
                )
                policy_violations.append(
                    PolicyViolation(
                        code="POL-03_DOC_OR_IDENTITY_MISMATCH",
                        title="Invalid Ownership Document Image",
                        detail=msg,
                        action_required="Upload a readable scan/photo of a real Nigerian ID, utility bill, or land title.",
                    )
                )
            elif submitted_doc_types:
                score += 15
                flags.append(
                    TrustFlag(
                        severity="green",
                        category="document",
                        title=f"{len(submitted_doc_types)} Verification Document(s) Submitted",
                        detail=f"Submitted with evidence: {', '.join(submitted_doc_types)}.",
                    )
                )

        if doc_audit.name_matches_landlord is True:
            score += 15
            flags.append(
                TrustFlag(
                    severity="green",
                    category="identity",
                    title="Owner Name Matches Submitted Document",
                    detail=doc_audit.notes or f"Landlord '{landlord_name}' aligns with extracted document owner.",
                )
            )
        elif doc_audit.name_matches_landlord is False:
            score -= 30
            msg = doc_audit.notes or f"Uploaded document belongs to '{doc_audit.extracted_owner_name}', not '{landlord_name}'."
            flags.append(
                TrustFlag(
                    severity="red",
                    category="identity",
                    title="CRITICAL: Owner Name Mismatch",
                    detail=msg,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-03_DOC_OR_IDENTITY_MISMATCH",
                    title="Landlord Name Does Not Match Document",
                    detail=msg,
                    action_required="Ensure Landlord Name matches the name on your uploaded ID/Deed/Utility bill.",
                )
            )

        if doc_audit.location_matches_listing is False:
            score -= 20
            msg = f"Document references '{doc_audit.extracted_location}', conflicting with '{neighborhood}'."
            flags.append(
                TrustFlag(
                    severity="red",
                    category="location",
                    title="Document Address Mismatch",
                    detail=msg,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-03_DOC_OR_IDENTITY_MISMATCH",
                    title="Document Address Conflicts With Listing",
                    detail=msg,
                    action_required="Verify property address/LGA matches the uploaded title or utility document.",
                )
            )

        # Bank Account Holder Name Lock Check (catches impersonators diverting offline transfers)
        if bank_account_holder.strip():
            honorifics = {"mr", "mrs", "ms", "chief", "alhaji", "dr", "engr", "barr", "pastor", "rev"}
            holder_tokens = {
                w for w in re.split(r"\W+", bank_account_holder.lower()) if len(w) >= 2 and w not in honorifics
            }
            landlord_tokens = {
                w for w in re.split(r"\W+", landlord_name.lower()) if len(w) >= 2 and w not in honorifics
            }
            doc_tokens = {
                w
                for w in re.split(r"\W+", (doc_audit.extracted_owner_name or "").lower())
                if len(w) >= 2 and w not in honorifics
            }
            matches_landlord = bool(holder_tokens & landlord_tokens)
            matches_doc = True if not doc_tokens else bool(holder_tokens & doc_tokens)
            if matches_landlord and matches_doc:
                score += 3
                flags.append(
                    TrustFlag(
                        severity="green",
                        category="identity",
                        title="Payout Bank Name Matches Owner",
                        detail=f"Bank recipient '{bank_account_holder.strip()}' aligns with verified owner identity.",
                    )
                )
            else:
                score -= 22
                msg = (
                    f"Bank recipient '{bank_account_holder.strip()}' does not match claimed landlord "
                    f"'{landlord_name}' or document owner."
                )
                flags.append(
                    TrustFlag(
                        severity="red",
                        category="identity",
                        title="Payout Bank Name Mismatch",
                        detail=msg,
                    )
                )
                policy_violations.append(
                    PolicyViolation(
                        code="POL-06_BANK_HOLDER_MISMATCH",
                        title="Payout Bank Account Holder Mismatch",
                        detail=msg,
                        action_required="Provide a receiving bank account belonging directly to the verified property owner.",
                    )
                )

        # Prohibited Upfront Fee Check
        desc_lower = f"{title} {description}".lower()
        if any(phrase in desc_lower for phrase in ["inspection fee", "pay before", "form fee", "registration fee", "send transport"]):
            score -= 25
            flags.append(
                TrustFlag(
                    severity="red",
                    category="pricing",
                    title="Prohibited Upfront Inspection Fee Mentioned",
                    detail="ZeroAgent NG forbids inspection or form fees prior to viewing.",
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-04_PROHIBITED_UPFRONT_FEE",
                    title="Prohibited Upfront Fee Mentioned",
                    detail="Description requests an inspection, form, or transport fee prior to viewing.",
                    action_required="Remove all upfront fee demands—viewings on ZeroAgent NG must be 100% free.",
                )
            )

        # Pricing Anomaly & Coaching
        if on_progress:
            on_progress(
                "pricing",
                f"Comparing asking price against {benchmark['neighborhood']} benchmark & flood risk...",
                92,
            )
        if variance_pct <= -60 and not is_distress_or_scrap and not doc_audit.name_matches_landlord:
            assessment = "Suspicious Bait Price"
            score -= 20
            coaching_tip = (
                f"Price is {abs(variance_pct)}% below {benchmark['neighborhood']} median without distress/document verification—high scam bait risk."
            )
            flags.append(
                TrustFlag(
                    severity="red",
                    category="pricing",
                    title=f"{abs(variance_pct)}% Bait-Price Anomaly",
                    detail=coaching_tip,
                )
            )
            policy_violations.append(
                PolicyViolation(
                    code="POL-05_BAIT_PRICE_OR_DISPUTE",
                    title="Suspicious Below-Market Bait Pricing",
                    detail=coaching_tip,
                    action_required="Adjust asking price closer to area range or attach distress proof & matching ID.",
                )
            )
        elif is_distress_or_scrap and price_ngn <= b_median:
            assessment = "Scrap / Fixer-Upper Value" if deal_type != DealType.BUY_LAND else "Distress / Below-Market Deal"
            score += 7
            coaching_tip = (
                f"Verified distress/fixer-upper price ({abs(variance_pct)}% under median). Zero agent fee saves ₦{agent_saved:,}."
            )
            flags.append(
                TrustFlag(
                    severity="green",
                    category="pricing",
                    title=f"Verified Direct Savings (₦{agent_saved:,} Saved)",
                    detail=coaching_tip,
                )
            )
        elif price_ngn > b_max:
            assessment = "Above Market — Coach to Reduce"
            coaching_tip = (
                f"Asking ₦{price_ngn:,} exceeds {benchmark['neighborhood']} max benchmark (₦{b_max:,}). "
                f"Lowering closer to ₦{b_median:,} can cut vacancy time by 3x."
            )
            flags.append(
                TrustFlag(
                    severity="yellow",
                    category="pricing",
                    title="Above Local Benchmark",
                    detail=coaching_tip,
                )
            )
        elif variance_pct < -15:
            assessment = "Distress / Below-Market Deal"
            score += 5
            coaching_tip = f"{abs(variance_pct)}% below neighborhood median + ₦{agent_saved:,} saved with zero agent fees."
            flags.append(
                TrustFlag(
                    severity="green",
                    category="pricing",
                    title=f"Strong Value Deal (Save ₦{agent_saved:,})",
                    detail=coaching_tip,
                )
            )
        else:
            assessment = "Verified Fair Deal"
            score += 5
            coaching_tip = f"Fair market direct price. Zero agent/legal fees save ₦{agent_saved:,} upfront."
            flags.append(
                TrustFlag(
                    severity="green",
                    category="pricing",
                    title=f"Fair Market Direct Price (Save ₦{agent_saved:,})",
                    detail=coaching_tip,
                )
            )

        trust_score = max(5, min(98, score))
        if vision_unverified_real_photo:
            trust_score = min(trust_score, 55)

        red_count = sum(1 for f in flags if f.severity == "red")

        if red_count >= 2 or trust_score < 45:
            tier = VerificationTier.QUARANTINED
            next_step = "BLOCKED BY ZEROAGENT POLICY: Held privately on Landlord Portal until flagged issues are fixed."
        elif (
            len(policy_violations) == 0
            and trust_score >= 88
            and ("Registered Survey Plan" in submitted_doc_types or "C of O" in submitted_doc_types)
            and doc_audit.name_matches_landlord is True
        ):
            tier = VerificationTier.REGISTRY_VERIFIED
            next_step = "Passed AI & title consistency checks. Confirm Survey Plan coordinates at State Lands Registry before final closing."
        elif len(policy_violations) == 0 and trust_score >= 68:
            tier = VerificationTier.AI_PRE_SCREENED
            next_step = "Published to buyers. Free physical inspection required before any payment."
        else:
            tier = VerificationTier.NEEDS_REVIEW
            next_step = "Saved privately on Landlord Portal. Fix the listed verification requirements and click 'Fix & Re-Verify' to publish."

        visibility = (
            "public"
            if (
                len(policy_violations) == 0
                and tier in {VerificationTier.AI_PRE_SCREENED, VerificationTier.REGISTRY_VERIFIED}
                and photo_audit.is_valid_real_estate_photo
                and photo_audit.matches_claimed_property_type
                and doc_audit.has_real_document_evidence
            )
            else "landlord_only"
        )

        report = VerificationReport(
            trust_score=trust_score,
            tier=tier,
            ai_mode=ai_mode,  # type: ignore[arg-type]
            document_audit=doc_audit,
            photo_audit=photo_audit,
            pricing_audit=PricingAudit(
                asking_price_ngn=price_ngn,
                benchmark_min_ngn=b_min,
                benchmark_max_ngn=b_max,
                benchmark_median_ngn=b_median,
                variance_percent=variance_pct,
                estimated_agent_fee_saved_ngn=agent_saved,
                typical_total_with_agent_ngn=price_ngn + agent_saved,
                assessment=assessment,  # type: ignore[arg-type]
                coaching_tip=coaching_tip,
            ),
            repair_estimate=repair_estimate,
            flood_risk_level=benchmark["flood_risk"],  # type: ignore[arg-type]
            flood_risk_note=benchmark["flood_note"],
            flags=flags,
            policy_violations=policy_violations,
            next_verification_step=next_step,
        )
        return report, visibility

    def _fallback_audit(
        self,
        *,
        landlord_name: str,
        state: str,
        lga: str,
        neighborhood: str,
        description: str,
        deal_type: DealType,
        submitted_doc_types: list[str],
        document_text_or_notes: str,
        is_distress_or_scrap: bool,
        has_uploaded_photos: bool = False,
        has_doc_images: bool = False,
    ) -> tuple[DocumentAudit, PhotoAudit, RepairEstimate]:
        doc_text = document_text_or_notes.strip()
        doc_lower = doc_text.lower()
        desc_lower = description.lower()

        owner_match: Optional[bool] = None
        extracted_owner: Optional[str] = None
        extracted_loc: Optional[str] = None
        extracted_ref: Optional[str] = None

        ref_match = re.search(r"([A-Z]{2,5}[-/][A-Z0-9-/]{3,16})", doc_text)
        if ref_match:
            extracted_ref = ref_match.group(1)

        if doc_text:
            own_m = re.search(r"(?:owner|name)\s*[:=-]\s*([A-Za-z .'-]{3,40})", doc_text, re.I)
            if own_m:
                extracted_owner = own_m.group(1).strip()
            else:
                extracted_owner = landlord_name if any(part.lower() in doc_lower for part in landlord_name.split() if len(part) > 2) else None

            if extracted_owner:
                landlord_tokens = {t.lower() for t in landlord_name.split() if len(t) > 2}
                doc_tokens = {t.lower() for t in extracted_owner.split() if len(t) > 2}
                owner_match = bool(landlord_tokens & doc_tokens)
            elif "mismatch" in doc_lower or "different owner" in doc_lower:
                owner_match = False
                extracted_owner = "Unmatched Third Party"

            loc_m = re.search(r"(?:address|location|lga)\s*[:=-]\s*([A-Za-z0-9 ,/'-]{3,50})", doc_text, re.I)
            if loc_m:
                extracted_loc = loc_m.group(1).strip()
                loc_match = (lga.lower() in extracted_loc.lower()) or (state.lower() in extracted_loc.lower()) or (
                    any(w.lower() in extracted_loc.lower() for w in neighborhood.split() if len(w) > 3)
                )
            else:
                extracted_loc = f"{neighborhood}, {lga}"
                loc_match = True
        else:
            loc_match = None

        watermark_flag = any(w in desc_lower or w in doc_lower for w in ["watermark", "cropped", "jiji", "screenshot"])
        dispute_flag = any(w in desc_lower or w in doc_lower for w in ["not for sale", "in dispute", "court case", "caveat emptor", "demolition mark"])

        doc_audit = DocumentAudit(
            submitted_doc_types=submitted_doc_types,
            has_real_document_evidence=bool(doc_text) or has_doc_images,
            is_valid_document_image=None,
            extracted_owner_name=extracted_owner,
            extracted_location=extracted_loc,
            extracted_reference_id=extracted_ref,
            name_matches_landlord=owner_match,
            location_matches_listing=loc_match,
            notes=(
                "Document fields cross-checked against landlord profile and location."
                if doc_text
                else "No supporting document scan or reference text supplied."
            ),
        )
        photo_audit = PhotoAudit(
            authentic_appearance=not watermark_flag,
            is_valid_real_estate_photo=not has_uploaded_photos,  # Real uploaded photos require Vision confirmation
            detected_photo_subject="pending live Vision AI check" if has_uploaded_photos else None,
            is_screenshot_or_downloaded=watermark_flag,
            watermark_or_reused_detected=watermark_flag,
            dispute_or_demolition_sign_detected=dispute_flag,
            matches_claimed_property_type=True,
            detected_condition=(
                ConditionGrade.RAW_LAND
                if deal_type == DealType.BUY_LAND
                else ConditionGrade.SCRAP_FIXER_UPPER
                if is_distress_or_scrap
                else ConditionGrade.MOVE_IN_READY
            ),
            notes=(
                "Warning: external screenshot or dispute cues flagged."
                if (watermark_flag or dispute_flag)
                else "Uploaded photo queued for Vision AI inspection."
                if has_uploaded_photos
                else "Text-only demo audit completed."
            ),
        )
        repair_est = RepairEstimate()
        if is_distress_or_scrap and deal_type != DealType.BUY_LAND:
            repair_est = RepairEstimate(
                estimated_cost_ngn=90_000,
                checklist=["Wall repainting & patching (₦35,000)", "Plumbing fittings check (₦30,000)", "Electrical switches & bulbs (₦25,000)"],
                recommended_rent_offset_months=4 if deal_type == DealType.RENT_TO_FIX else 0,
                summary="Estimated light renovation cost eligible for Rent-to-Fix offset.",
            )
        return doc_audit, photo_audit, repair_est

    # ------------------------------------------------------------------
    # 3. NATURAL LANGUAGE PIDGIN / ENGLISH SMART SEARCH
    # ------------------------------------------------------------------
    def smart_search(
        self,
        query: str,
        listings: list[Listing],
        state_filter: Optional[str] = None,
        deal_type_filter: Optional[DealType] = None,
        max_price_ngn: Optional[int] = None,
    ) -> tuple[str, str, dict[str, Any], list[Listing]]:
        q = query.strip()
        ai_mode: str = "smart-fallback"
        parsed_filters: dict[str, Any] = {
            "state": state_filter,
            "deal_type": deal_type_filter.value if deal_type_filter else None,
            "max_price_ngn": max_price_ngn,
            "keywords": [],
        }
        interpreted = "Showing verified direct-landlord properties matching your filters."

        if q:
            ai_parsed = self._call_gemini_json(
                f"""
Parse this Nigerian housing/land search query (may be English or Nigerian Pidgin):
Query: {json.dumps(q)}

Return strict JSON:
- state (string or null, e.g. "Cross River", "Lagos", "FCT Abuja", "Rivers")
- deal_type ("rent", "buy_house", "buy_land", "rent_to_fix", or null)
- max_price_ngn (integer or null; e.g. 250k -> 250000, 1.5m -> 1500000)
- keywords (list of lowercase location/feature keywords like ["unical", "goldie", "self-con", "akpabuyo", "epe", "scrap", "shared"])
- interpreted_intent (short plain-English summary of what user wants)
"""
            )
            if ai_parsed:
                ai_mode = "gemini"
                parsed_filters["state"] = state_filter or ai_parsed.get("state")
                parsed_filters["deal_type"] = (
                    deal_type_filter.value if deal_type_filter else ai_parsed.get("deal_type")
                )
                parsed_filters["max_price_ngn"] = max_price_ngn or ai_parsed.get("max_price_ngn")
                parsed_filters["keywords"] = [str(k).lower() for k in (ai_parsed.get("keywords") or [])]
                interpreted = str(ai_parsed.get("interpreted_intent") or interpreted)
            else:
                parsed_filters, interpreted = self._fallback_parse_search(
                    q, state_filter, deal_type_filter, max_price_ngn
                )

        # Score and filter listings
        scored: list[tuple[int, Listing]] = []
        for item in listings:
            if parsed_filters.get("state") and parsed_filters["state"].lower() not in item.state.lower():
                continue
            if parsed_filters.get("deal_type") and parsed_filters["deal_type"] != item.deal_type.value:
                continue
            if parsed_filters.get("max_price_ngn") and item.price_ngn > int(parsed_filters["max_price_ngn"]):
                continue

            haystack = (
                f"{item.title} {item.description} {item.pidgin_summary} {item.state} {item.lga} "
                f"{item.neighborhood} {item.property_type} {' '.join(item.amenities)}"
            ).lower()
            score = item.verification.trust_score
            kws = parsed_filters.get("keywords") or []
            if kws:
                hits = sum(1 for kw in kws if kw in haystack)
                if hits == 0 and q:
                    # Keep soft matches if explicit filters already matched, else penalize heavily
                    score -= 40
                else:
                    score += hits * 25
            if item.is_distress_or_scrap:
                score += 10
            scored.append((score, item))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        return ai_mode, interpreted, parsed_filters, [item for _, item in scored]

    def _fallback_parse_search(
        self,
        q: str,
        state_filter: Optional[str],
        deal_type_filter: Optional[DealType],
        max_price_ngn: Optional[int],
    ) -> tuple[dict[str, Any], str]:
        lower = q.lower()
        detected_state = state_filter
        if not detected_state:
            if any(w in lower for w in ["calabar", "cross river", "crs", "unical", "akpabuyo", "odukpani", "ikom", "marian", "goldie"]):
                detected_state = "Cross River"
            elif any(w in lower for w in ["lagos", "ikorodu", "epe", "ajah", "yaba", "surulere", "alimosho"]):
                detected_state = "Lagos"

        detected_deal = deal_type_filter.value if deal_type_filter else None
        if not detected_deal:
            if any(w in lower for w in ["land", "plot"]):
                detected_deal = "buy_land"
            elif any(w in lower for w in ["rent-to-fix", "rent to fix", "scrap", "fixer"]):
                detected_deal = "rent_to_fix"
            elif any(w in lower for w in ["buy house", "house for sale"]):
                detected_deal = "buy_house"

        detected_max = max_price_ngn
        if not detected_max:
            m_match = re.search(r"(\d+(?:\.\d+)?)\s*(m|million)\b", lower)
            k_match = re.search(r"(\d+(?:,\d{3})*|\d+)\s*k\b", lower)
            if m_match:
                detected_max = int(float(m_match.group(1)) * 1_000_000)
            elif k_match:
                detected_max = int(k_match.group(1).replace(",", "")) * 1_000

        stop_words = {"find", "me", "cheap", "under", "near", "with", "no", "agent", "fee", "for", "in", "or", "and", "the", "a", "house"}
        tokens = [t.strip(",.?!₦") for t in lower.split() if len(t) > 2 and t not in stop_words and not re.match(r"^\d+[km]?$", t)]
        filters = {
            "state": detected_state,
            "deal_type": detected_deal,
            "max_price_ngn": detected_max,
            "keywords": tokens[:6],
        }
        parts = []
        if detected_deal:
            parts.append(detected_deal.replace("_", " "))
        if detected_state:
            parts.append(f"in {detected_state}")
        if detected_max:
            parts.append(f"under ₦{detected_max:,}")
        intent = f"Searching {' '.join(parts) if parts else 'direct verified listings'} without agent fees."
        return filters, intent

    # ------------------------------------------------------------------
    # 4. DIRECT AGREEMENT & DUE-DILIGENCE CHECKLIST GENERATOR
    # ------------------------------------------------------------------
    def generate_agreement(self, listing: Listing, req: AgreementRequest) -> AgreementResponse:
        is_land_or_sale = listing.deal_type in {DealType.BUY_LAND, DealType.BUY_HOUSE}
        offset_amt = req.proposed_repair_offset_ngn or listing.verification.repair_estimate.estimated_cost_ngn
        closing_date = req.move_in_or_closing_date or "Upon physical inspection & document verification"

        ai_data = self._call_gemini_json(
            f"""
Draft a clear, plain-English Nigerian Direct Property Agreement Summary & Due-Diligence Checklist (NO agent/middleman fees).
Property: {listing.title} ({listing.neighborhood}, {listing.lga}, {listing.state})
Deal Type: {listing.deal_type.value} | Price: ₦{listing.price_ngn:,} ({listing.price_unit})
Landlord/Seller: {listing.landlord_name} ({listing.landlord_phone})
Buyer/Tenant: {req.buyer_or_tenant_name} ({req.buyer_or_tenant_phone})
Repair Offset Amount (if Rent-to-Fix): ₦{offset_amt:,}
Trust Score: {listing.verification.trust_score}/100 ({listing.verification.tier.value})
Document Reference Extracted: {listing.verification.document_audit.extracted_reference_id}

Return strict JSON:
- agreement_title (string)
- english_agreement (multiline string formatted cleanly with numbered clauses, mentioning 0% agency fee and physical inspection condition)
- pidgin_summary_points (list of 4-5 clear bullet points in Nigerian Pidgin explaining the deal & protections)
- due_diligence_checklist (list of 5 concrete steps for {listing.state} before paying any money)
"""
        )

        safety_warning = (
            "MANDATORY SAFETY RULE: Never transfer rent, deposit, or land purchase money before physically "
            "inspecting the property, confirming the seller's original NIN/title documents in person, and "
            "(for land/house purchase) charting the Survey Plan at the State Ministry of Lands."
        )

        if ai_data:
            return AgreementResponse(
                ai_mode="gemini",
                agreement_title=str(ai_data.get("agreement_title") or f"Direct Agreement — {listing.title}"),
                english_agreement=str(ai_data.get("english_agreement") or ""),
                pidgin_summary_points=[str(x) for x in (ai_data.get("pidgin_summary_points") or [])],
                due_diligence_checklist=[str(x) for x in (ai_data.get("due_diligence_checklist") or [])],
                mandatory_safety_warning=safety_warning,
            )

        # Deterministic clean template fallback
        if is_land_or_sale:
            title = f"DIRECT OFFER & DUE-DILIGENCE MEMORANDUM — {listing.neighborhood.upper()}"
            body = f"""DIRECT PROPERTY PURCHASE MEMORANDUM (ZERO AGENCY FEE)
Date / Target Closing: {closing_date}
Property: {listing.title}
Location: {listing.neighborhood}, {listing.lga} LGA, {listing.state} State
Agreed Direct Price: ₦{listing.price_ngn:,} (Zero Agent Commission — ₦{listing.verification.pricing_audit.estimated_agent_fee_saved_ngn:,} Saved)

PARTIES:
1. Seller / Owner: {listing.landlord_name} ({listing.landlord_phone})
2. Buyer: {req.buyer_or_tenant_name} ({req.buyer_or_tenant_phone or 'Phone to be confirmed'})

KEY TERMS:
1. Direct Transaction: Both parties confirm no agent fee, inspection fee, or hidden commission applies.
2. Title & Charting Condition: Seller shall present original {', '.join(listing.verification.document_audit.submitted_doc_types) or 'Title & Survey Documents'} (Ref: {listing.verification.document_audit.extracted_reference_id or 'To be inspected'}) for independent Ministry of Lands charting prior to final payment.
3. Vacant & Dispute-Free Warranty: Seller warrants the property is free from family/community dispute, court caveat, or government acquisition.
4. Execution: Formal Deed of Assignment and Purchase Receipt to be signed with witnesses upon physical verification."""
        else:
            offset_clause = (
                f"\n3. Rent-to-Fix Repair Offset: Tenant is authorized to execute approved repairs up to ₦{offset_amt:,} with receipts, credited directly as {listing.verification.repair_estimate.recommended_rent_offset_months or 4} month(s) rent offset."
                if listing.deal_type == DealType.RENT_TO_FIX
                else ""
            )
            title = f"DIRECT TENANCY MEMORANDUM — {listing.neighborhood.upper()}"
            body = f"""DIRECT RESIDENTIAL TENANCY MEMORANDUM (ZERO AGENT & LEGAL FEE)
Target Move-In: {closing_date}
Property: {listing.title}
Location: {listing.neighborhood}, {listing.lga} LGA, {listing.state} State
Annual Direct Rent: ₦{listing.price_ngn:,} / year (Saved ₦{listing.verification.pricing_audit.estimated_agent_fee_saved_ngn:,} in Agent/Legal Fees)

PARTIES:
1. Landlord: {listing.landlord_name} ({listing.landlord_phone})
2. Tenant: {req.buyer_or_tenant_name} ({req.buyer_or_tenant_phone or 'Phone to be confirmed'})

KEY TERMS:
1. Zero Middleman Fees: Total upfront payment covers agreed rent only—no inspection fee, agency fee, or inflated legal fee.
2. Peaceful Enjoyment & Utilities: Landlord confirms original ownership/authority and discloses PHED/IKEDC meter and water status.{offset_clause}
4. Notice & Renewal: Standard statutory notice applies before rent review or termination."""

        pidgin_points = [
            f"Direct deal between {req.buyer_or_tenant_name} and {listing.landlord_name} — zero agent cut (you save ₦{listing.verification.pricing_audit.estimated_agent_fee_saved_ngn:,}).",
            "No pay any 'inspection fee' or transfer kobo before you enter the house/land with your eyes.",
            f"Check landlord original ID and paper ({', '.join(listing.verification.document_audit.submitted_doc_types) or 'Deed/Bill'}) physically.",
            f"Flood/area note for {listing.neighborhood}: {listing.verification.flood_risk_note}",
        ]
        if listing.deal_type == DealType.RENT_TO_FIX:
            pidgin_points.append(
                f"Rent-to-Fix protection: Any approved repair up to ₦{offset_amt:,} must get signed receipt so e count inside your rent."
            )

        checklist = [
            f"Verify {listing.landlord_name}'s physical NIN / Government ID matches the property document name.",
            "Visit the property in daylight and ask neighbors/street leadership if there is any dispute.",
            f"Inspect drainage & flood marks ({listing.verification.flood_risk_level} risk area).",
            "For land or house purchase: take Survey Plan coordinates to State Ministry of Lands for charting.",
            "Pay via traceable bank transfer directly to the verified owner's matching bank account—never cash to a third party.",
        ]

        return AgreementResponse(
            ai_mode="smart-fallback",
            agreement_title=title,
            english_agreement=body,
            pidgin_summary_points=pidgin_points,
            due_diligence_checklist=checklist,
            mandatory_safety_warning=safety_warning,
        )
