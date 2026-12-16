# Final Build & Verification Implementation Plan — ZeroAgent NG

**Status:** Awaiting user approval (no app code edited yet).  
**Target Workspace:** `c:\Users\HOME\hackathon`

---

## 1. Clarifications from Your Review

1. **Why the Design Prototype Showed 3 Cards Instead of 5:**
   * `design/zeroagent-ui-prototype.html` is a static visual mockup where only 3 sample HTML `<article>` cards were typed out, while the header text said `"5 available properties"`.
   * On the real live app (`/`), **all 5+ available properties** load dynamically from FastAPI—nothing is hidden by a secret filter.
2. **Every Menu Button Will Have Real Working Results:**
   * Currently, clicking **`Buy House`** in the navbar returns `0` listings because our 6 seeded properties cover `rent`, `rent_to_fix`, `buy_land`, and `quarantined`, with no `buy_house` seed yet.
   * **Fix:** Add **1 realistic `buy_house` seeded listing** (a distress 3-bedroom bungalow in Calabar Municipal / Ikot Ishie with clean photo) so **every single navigation button** (`All`, `Rent`, `Buy Land`, `Rent-to-Fix`, `Buy House`, `Market Index`, `Landlord Portal`) immediately delivers rich, working content.

---

## 2. Part A — Strict AI Verification & Private Landlord Hold Policy

(Incorporating `verification_accuracy_plan.md` cleanly into `backend/` & `frontend/`):

1. **Labeled Multimodal Inspection (`backend/app/services/ai_engine.py`):**
   * Validate uploaded image integrity & minimum resolution (`>= 200×200`) via Pillow.
   * Label every image explicitly before sending to Gemini: `[PROPERTY PHOTO 1]`, `[OWNERSHIP / ID DOCUMENT 1]`.
2. **Gate 0 Real-Estate Photo Enforcement:**
   * Require Gemini Vision to evaluate:
     * `is_valid_real_estate_photo` (`bool`: house exterior, interior room, building, or land plot only)
     * `detected_photo_subject` (`str`: exact description of what AI sees, e.g. `"selfie"`, `"sneaker"`, `"laptop"`)
     * `is_screenshot_or_downloaded` (`bool`: detects phone bars, watermarks, ad overlays)
     * `matches_claimed_property_type` (`bool`: e.g. rejects indoor room for `buy_land`)
3. **Zero-Cheat Document OCR & Safe Fallback:**
   * Ticking checkboxes alone (`"NIN Slip"`, `"PHED Bill"`) without uploading an actual document scan earns **`0` points**.
   * When Gemini is unavailable/fails during a real photo upload, cap `tier` at **`Needs Action / Manual Review`** (`trust_score <= 55`) and **never** auto-publish to public buyers.
4. **Duplicate Photo Hash Check (`backend/app/storage.py`):**
   * Hash uploaded property photos (`SHA-256` + Pillow perceptual average hash) to flag recycled/stolen photos across listings.
5. **Private Landlord Hold & Organizational Policy Codes (`POL-01`–`POL-05`):**
   * Every upload runs AI verification **immediately and automatically**.
   * **If it passes** (`AI Pre-Screened` or `Registry & Physically Verified`): `visibility = "public"` → appears immediately on Buyer Marketplace (`/`).
   * **If it fails real checks** (`POL-01_NON_PROPERTY_PHOTO`, `POL-02_SCREENSHOT_OR_WATERMARK`, `POL-03_DOC_OR_IDENTITY_MISMATCH`, `POL-04_PROHIBITED_UPFRONT_FEE`, `POL-05_BAIT_PRICE_OR_DISPUTE`):
     * Saved privately (`visibility = "landlord_only"`) — **hidden from all public buyers**.
     * Shown inside **Landlord Portal (`/landlord` → `Manage Properties`)** with exact AI failure reasons, Policy Codes, and a **"Fix & Re-Verify"** modal (`POST /api/listings/{id}/reverify`) so the landlord can replace the photo/doc or fix the price and re-run AI verification until it passes.

---

## 3. Part B — Nationwide State Support & Complete Menu Coverage

1. **All 36 Nigerian States + FCT Abuja (`frontend/src/lib/nigeriaStates.ts` & `backend/app/data/nigeria_benchmarks.py`):**
   * Search bar dropdown and Landlord Upload dropdown include **All States**, pinning **Cross River** and **Lagos** first, followed alphabetically by all 36 states + FCT Abuja.
   * Update `find_benchmark()` in `nigeria_benchmarks.py` so any Nigerian state without a custom neighborhood entry gets a clean **National Default Benchmark** (`20%` typical agent cut, realistic national rent/land bounds, and standard due-diligence note) instead of defaulting silently to Calabar South!
2. **Add `Buy House` Seeded Listing + Photo:**
   * Generate/stage 1 clean Nigerian 3-bedroom bungalow photo (`calabar-bungalow.jpg`) and add `crs-ikotishie-006` (`deal_type = "buy_house"`) in `seed_listings.py` so every menu tab has live properties.

---

## 4. Part C — Approved UI/UX Execution

1. **Buyer Marketplace (`/` — `frontend/src/app/page.tsx` & `ListingCard.tsx`):**
   * Keep the **deep emerald editorial hero** + frosted Trust Shield card + overlapping 4-metric bar (`-mt-7`).
   * Keep the **photo-first Airbnb-style cards** from the prototype (`ListingCard.tsx`) with English/Pidgin toggle, bookmark hearts, clean price + agent savings pill, and 1-line tailored spec footer.
2. **Every Menu Button Wired & Polished (`Navbar.tsx`, `ListingDetailModal.tsx`, `/impact`, `/landlord`):**
   * `All`, `Rent`, `Buy Land`, `Rent-to-Fix`, `Buy House` filter cleanly and keep URL + active highlight in sync across desktop and mobile.
   * `Market Index` (`/impact`) displays live benchmarks + collapsible ZeroAgent Organizational Policy & Supply Architecture.
   * `Landlord Portal` (`/landlord`) displays **Upload Property** (3-step wizard) and **Manage Properties** (Public Live vs. Hidden Policy Hold cards, exact AI failure reasons, **Fix & Re-Verify** uploader, **Mark Rented/Sold**, and **Delete**).

---

## 5. Verification Plan (Only Run After Implementation Approval)
1. Backend unit tests (`backend/tests/test_engine.py`): test non-house photo hold (`POL-01` → `visibility == "landlord_only"`), zero-cheat doc check, `reverify` pass → `visibility == "public"`, `buy_house` seed, and nationwide state fallback.
2. Frontend `tsc --noEmit`, `npm run lint`, and `npm run build` (`0` errors).
3. Update `process.md` with chronological Entry 18 and provide clean commit message for you to push.
