# Implementation Plan — Strict AI Verification & Non-Property Photo Gate

**Status:** Proposal awaiting user approval (no code edited yet).  
**Target Workspace:** `c:\Users\HOME\hackathon`

---

## 1. Exact Root Causes Found in the Current Code

Inspecting `backend/app/services/ai_engine.py` and `backend/app/main.py` revealed **4 exact reasons** why uploading an unrelated (non-house) image currently gets approved:

1. **`matches_claimed_property_type` Is Ignored in Scoring (`ai_engine.py` lines 383 & 471–494):**
   * Gemini populates `photo_audit.matches_claimed_property_type`, but the Trust Score logic only checks `watermark_or_reused_detected` and `not authentic_appearance`.
   * Result: A real photo of a shoe, selfie, laptop, or car looks "authentic" (no watermark), so it receives **`+8` points** instead of being blocked.
2. **Property Photos & Documents Are Sent Unlabeled (`ai_engine.py` line 337):**
   * `all_images = (property_images or [])[:2] + (doc_images or [])[:1]` sends all images in one flat array without telling Gemini which image is the property photo and which is the ownership document.
3. **Checkboxes Without Real Documents Still Award `+30` Points (`ai_engine.py` lines 418–448):**
   * Ticking `"NIN Slip"` or `"PHED Utility Bill"` without uploading an actual document scan or OCR text still awards `+15` (docs attached) and can fall back to `name_matches_landlord = True` (`+15`), pushing invalid uploads above the `68`-point `AI Pre-Screened` threshold.
4. **Silent Fallback Approves Failed Vision Calls (`ai_engine.py` lines 399–411):**
   * If a Gemini Vision call fails or returns `None`, `_fallback_audit` defaults `authentic_appearance = True`, allowing unverified uploads to pass into `AI Pre-Screened`.

---

## 2. Proposed 5-Layer Verification Upgrade

### Layer 1 — Image Integrity & Labeled Multimodal Parts (`ai_engine.py`)
* Validate every uploaded image with **Pillow** (`verify()`, minimum dimensions `>= 200×200`, reject unreadable/corrupt uploads).
* Send each image to Gemini with an explicit label immediately before its bytes part:
  * `[PROPERTY PHOTO 1]: ...`
  * `[TITLE OR ID DOCUMENT 1]: ...`
* Enforce **at least 1 uploaded property photo** for standard submissions (demo presets can still opt into sample assets explicitly).

### Layer 2 — Gate 0: Strict Real-Estate Subject & Type Verification (Hard Blocker)
Update the Gemini Vision JSON schema to evaluate property photos strictly first:
* `is_valid_real_estate_photo` (`boolean`): `true` **only** if the image clearly depicts a house/apartment exterior, interior room, building under construction, or land/plot.
* `detected_photo_subject` (`string`): Exact description of what is in the image (e.g., `"human portrait / selfie"`, `"sneaker on table"`, `"2-bedroom concrete flat"`, `"cleared bush plot"`).
* `is_screenshot_or_downloaded` (`boolean`): Detects phone status bars, browser chrome, watermarks (Jiji/PropertyPro/Instagram/stock), or recycled ad overlays.
* `matches_claimed_property_type` (`boolean`): Verifies photo matches the claimed deal (e.g., rejects a bedroom photo for a `buy_land` listing, or raw bush for a `Move-in Ready` flat).

**Enforcement Rule:**
* If `is_valid_real_estate_photo == false` **or** `matches_claimed_property_type == false` **or** `is_screenshot_or_downloaded == true`:
  * **Option 1 (Recommended): Hard Reject (`HTTP 422`)** on non-property photos so junk/unrelated images are rejected immediately with a clear error: *"Rejected: Uploaded photo shows `[detected_photo_subject]`, not a valid `[property_type]`."* While keeping **Quarantine** for property-looking scam traps (bait pricing, wall dispute warnings, owner mismatch).
  * **Option 2:** Save everything that fails as `High Scam Risk — Quarantined` (`trust_score <= 20`).

### Layer 3 — Anti-Checkbox-Gaming Document OCR Verification
* Separate **Claimed Docs** (checkboxes) from **Verified Document Evidence** (actual uploaded `doc_images` or OCR text):
  * Checkboxes alone with **no uploaded document image** earn **`0` points** and cap the listing at **`Needs Manual Review`** (never `AI Pre-Screened` or `Registry Verified` without real evidence).
  * When `doc_images` are provided, Gemini verifies `is_valid_document_image == true` (rejects random non-document photos), extracts `extracted_owner_name`, `extracted_doc_type`, `extracted_location`, and `extracted_reference_id`, and compares them against `landlord_name` and `state`/`lga`/`neighborhood`.
* **Tier 2 (`Registry & Physically Verified`)** requires: `trust_score >= 88`, an uploaded & OCR-matched `Registered Survey Plan` or `C of O` scan, valid real-estate photos, and explicit registry-check metadata.

### Layer 4 — Zero-Cheat Fallback Policy (No Blind Approvals)
* If `property_images` were uploaded and Gemini fails or no `GEMINI_API_KEY` is configured:
  * **Cap `tier` at `Needs Manual Review`** (`trust_score <= 55`) with a clear yellow notice (*"Automated Vision verification unavailable — cannot auto-approve uploaded photos"*).
  * Never silently mark an uninspected photo upload as `AI Pre-Screened`.

### Layer 5 — Duplicate / Recycled Photo Detection (`storage.py`)
* Compute a lightweight perceptual/content hash (`SHA-256` + Pillow average hash) on uploaded property photos.
* Reject or flag (`-30` points, red flag) if a landlord uploads an image already tied to another owner/listing.

---

## 3. Realistic Accuracy Expectations
* **Rejecting non-house photos, screenshots, watermarks, & obvious doc-name mismatches:** **~95%–99%** with labeled Gemini Vision + Gate 0 schema + Pillow validation + duplicate hashing + zero-cheat fallback.
* **Proving a printed government title (C of O / Survey) isn't a sophisticated physical forgery:** Remains **Tier 2 (State Ministry of Lands charting + physical inspection)**, which is why the UI explicitly distinguishes `AI Pre-Screened` from `Registry & Physically Verified`.

---

## 4. Planned File Changes (Pending Your Approval)
1. `backend/app/models.py` — Add `is_valid_real_estate_photo`, `detected_photo_subject`, `is_valid_document_image`, and `photo_hashes` fields.
2. `backend/app/storage.py` — Add duplicate photo hash lookup across stored listings.
3. `backend/app/services/ai_engine.py` — Implement labeled multimodal parts, Gate 0 rejection logic, zero-cheat document scoring, and safe fallback capping.
4. `backend/app/main.py` — Enforce photo presence on real uploads and return clear rejection details when Gate 0 fails.
5. `frontend/src/app/landlord/page.tsx` — Require property photo upload on non-preset submissions and display clear Gate 0 rejection guidance (*what AI saw vs. what's needed*).
6. `backend/tests/test_engine.py` & `process.md` — Add unit tests for non-house image rejection & document gating, and log Entry 17.
