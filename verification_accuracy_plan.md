# Verification Accuracy & Organizational Policy Plan — ZeroAgent NG

**Status:** Pending user approval (app code untouched until approved).  
**Target Workspace:** `c:\Users\HOME\hackathon`

---

## 1. Root Causes Diagnosed in Current Code (`ai_engine.py` & `main.py`)

1. **`matches_claimed_property_type` Is Never Enforced (`ai_engine.py` lines 383 & 471–494):**
   * Gemini sets `matches_claimed_property_type`, but Trust Score logic only penalizes watermarks or `not authentic_appearance`. Uploading an unrelated photo (e.g., a shoe, selfie, or laptop) still earns **`+8` points** and can pass.
2. **Unlabeled Image Array (`ai_engine.py` line 337):**
   * `property_images` and `doc_images` are concatenated without labels, preventing Gemini from distinguishing which image is the property vs. which is the ownership document.
3. **Checkboxes Without Real Scans Still Award `+30` Points (`ai_engine.py` lines 418–448):**
   * Ticking `"NIN Slip"` or `"PHED Utility Bill"` without uploading an actual document image or OCR proof still boosts the score into `AI Pre-Screened`.
4. **Silent Fallback Approves Unaudited Images (`ai_engine.py` lines 399–411):**
   * If Gemini fails or returns `None`, `_fallback_audit` assumes `authentic_appearance = True`, approving unverified photos.

---

## 2. Core Product Policy: Instant AI Screening + Private Landlord Staging

Per product policy, **verification runs instantly and automatically with AI upon upload**, with strict public gating:

1. **Pass (`AI Pre-Screened` or `Registry & Physically Verified`):**
   * Published immediately to the **Buyer & Tenant Marketplace (`/`)** as `available`.
2. **Does Not Pass Real Verification (`Needs Landlord Action` or `Policy Blocked`):**
   * **Saved privately** in storage so the landlord does not lose their work, **NOT posted to the general public** (`/` never shows it to buyers/tenants).
   * Appears **only inside the Landlord Portal (`/landlord` → `Manage Properties`)** with:
     * **Exact AI Failure Reasons** (e.g., *"Property photo shows a laptop/portrait instead of a house or land plot"*, *"No ownership document scan attached"*, *"Name on ID does not match Landlord Name"*).
     * **Standardized Policy Code(s)** (`POL-01` through `POL-05`) building an auditable **ZeroAgent Organizational Enforcement Policy**.
     * **"Fix & Re-Verify" Flow** so the landlord can replace the photo, attach the missing document, or adjust the price and re-run instant AI verification until it passes.

---

## 3. 5-Layer Technical Verification Pipeline

### Layer 1 — Image Integrity & Labeled Multimodal Parts (`ai_engine.py`)
* Validate uploaded files via **Pillow** (`verify()`, minimum `200×200` dimensions, reject corrupt files).
* Label every image explicitly in Gemini's prompt payload:
  * `[PROPERTY PHOTO 1]: ...`
  * `[OWNERSHIP / ID DOCUMENT 1]: ...`

### Layer 2 — Gate 0: Real-Estate Subject & Type Verification
Extend Gemini Vision schema with strict subject validation:
* `is_valid_real_estate_photo` (`bool`): `true` **only** if photo clearly depicts a building exterior, interior room, uncompleted structure, or land plot.
* `detected_photo_subject` (`str`): Exact description of what AI observed (e.g. `"person selfie"`, `"car"`, `"2-bedroom flat"`).
* `is_screenshot_or_downloaded` (`bool`): Flags phone status bars, browser UI, classifieds watermarks, or overlaid ad graphics.
* `matches_claimed_property_type` (`bool`): Rejects mismatches (e.g., indoor room uploaded for `buy_land`).

### Layer 3 — Anti-Checkbox-Gaming Document OCR
* Checkboxes alone earn **`0` points**.
* Real document images (`doc_images`) are audited for `is_valid_document_image == true`, extracting `extracted_owner_name`, `extracted_doc_type`, `extracted_location`, and `extracted_reference_id`.
* **Tier 1 (`AI Pre-Screened`)** requires valid real-estate photos (`is_valid_real_estate_photo == true` & `matches_claimed_property_type == true`), zero policy blocks, AND matching identity/document proof (or explicit `Needs Action` private hold if missing).
* **Tier 2 (`Registry & Physically Verified`)** requires `trust_score >= 88`, valid `Registered Survey Plan` or `C of O` scan matching owner/location, and registry charting confirmation.

### Layer 4 — Zero-Cheat Fallback Policy
* If `property_images` were uploaded and Gemini fails or no `GEMINI_API_KEY` is configured, cap `tier` at **`Needs Landlord Action / Manual Review`** (`trust_score <= 55`) and **keep hidden from public buyers**—never auto-approve uninspected photos.

### Layer 5 — Duplicate Photo Detection & Organizational Policy Rules (`storage.py`)
* Compute `SHA-256` + Pillow average perceptual hash on uploaded property photos to catch recycled/stolen photos across listings.
* **ZeroAgent Organizational Policy Codes:**
  * `POL-01_NON_PROPERTY_PHOTO`: Uploaded photo does not depict a real building, room, or land plot.
  * `POL-02_SCREENSHOT_OR_WATERMARK`: Recycled, cropped, or watermarked external listing image detected.
  * `POL-03_DOC_OR_IDENTITY_MISMATCH`: Missing document scan or extracted owner/location disagrees with seller profile.
  * `POL-04_PROHIBITED_UPFRONT_FEE`: Description demands inspection, form, or transport fees prior to viewing.
  * `POL-05_BAIT_PRICE_OR_DISPUTE`: Extreme below-market bait anomaly without proof, or wall dispute/demolition markings detected.
  * *(Repeat Policy Rule: Landlords accumulating 3+ `POL-02`/`POL-04`/`POL-05` flags can be flagged for account suspension / manual scout review.)*

---

## 4. Planned Files to Update (Upon Approval)
1. `backend/app/models.py` — Add `visibility: Literal["public", "landlord_only"]`, `policy_violations: list[PolicyViolation]`, `detected_photo_subject`, `is_valid_real_estate_photo`, `is_valid_document_image`, and `photo_hashes`.
2. `backend/app/storage.py` — Add duplicate hash checking, `reverify` update helper, and strict `public_only=True` filtering for buyer/search routes.
3. `backend/app/services/ai_engine.py` — Labeled multimodal Gemini parts, Gate 0 enforcement, zero-cheat doc scoring, policy code generator, and safe fallback capping.
4. `backend/app/main.py` — Save failed/incomplete listings privately (`visibility="landlord_only"`), add `POST /api/listings/{id}/reverify` for Landlord Portal re-verification, and return exact failure reasons.
5. `frontend/src/app/landlord/page.tsx` — Show **"Hidden — Action Needed"** badges, exact policy violation explanations, and **"Fix & Re-Verify"** action inside `Manage Properties`.
6. `backend/tests/test_engine.py` & `process.md` — Add automated tests for non-house photo blocking, private landlord hold, re-verification pass, and log Entry 18.
