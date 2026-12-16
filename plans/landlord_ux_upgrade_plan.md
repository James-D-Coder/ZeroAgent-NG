# Landlord UX Upgrade Plan — Draft Persistence, 774-LGA Dropdowns & Live Verification Progress

## Objectives
1. **Save & Restore Work Across Navigation:** Landlords navigating between `/landlord` and `/` (Homepage) or refreshing never lose partially filled property forms.
2. **Selectable States & LGAs Across Nigeria:** Replace manual LGA typing with clean dependent dropdowns powered by an npm Nigeria geo package covering all 36 states + FCT Abuja and all 774 LGAs.
3. **Realistic Multi-Stage Audit Progression:** Replace the static `"Auditing..."` button with a live stage-by-stage verification pipeline showing real backend progress across video → photos → documents → benchmarks → completion.

---

## 1. Persistent Landlord Drafts (`frontend/src/app/landlord/page.tsx`)
- **Per-Seller Auto-Save (`localStorage`):**
  - Save the active wizard state (`portalTab`, `step`, `rawInput`, `title`, `description`, `pidginSummary`, `state`, `lga`, `neighborhood`, `dealType`, `propertyType`, `bedrooms`, `priceNgn`, `isScrap`, `amenities`, `landlordName`, `landlordPhone`, `selectedDocs`, `docNotes`, `bankName`, `bankAccountHolder`) under `zeroagent_landlord_draft_v1_<seller.id>` whenever fields change.
  - Restore the saved draft cleanly when the seller returns from `/` or logs back in.
- **Explicit Controls & Clarity:**
  - Show a subtle `"Draft saved"` status badge + **`Save Draft`** and **`Discard Draft`** controls in the wizard header.
  - Clear the saved draft automatically once `Verify & Publish` completes cleanly.
  - Display a brief reminder if a restored draft reaches Step 3 without attached photos/videos (browsers cannot persist raw binary `File` objects across page reloads).

---

## 2. Selectable Nigerian States & 774 LGAs (`naija-state-local-government`)
- **Install Package (`frontend/`):** Add `naija-state-local-government` (`npm install naija-state-local-government`), a zero-dependency package listing all 36 Nigerian states + FCT and all 774 LGAs.
- **Typed Adapter (`frontend/src/lib/nigeriaLocations.ts`):**
  - Create a lightweight helper (with clean TypeScript module declaration) returning:
    - `ALL_NIGERIAN_STATES`: pins `Cross River`, `Lagos`, and `FCT Abuja` at the top for quick access, followed alphabetically by all remaining states.
    - `getLgasForState(state: string): string[]`: maps normalized state names (`FCT Abuja` ↔ `FCT` / `Federal Capital Territory`) to that state's exact official LGAs.
- **Dependent `<select>` Dropdowns (`landlord/page.tsx`):**
  - Convert both **State** and **LGA** inputs into clean `<select>` pickers.
  - Changing **State** automatically refreshes the **LGA** dropdown options and resets `lga` to the first valid LGA of the selected state (unless a matching preset sets both explicitly).

---

## 3. Live Multi-Stage Verification Progression (NDJSON Stream + Progress UI)

### Backend (`backend/app/main.py` & `backend/app/services/ai_engine.py`)
- Extract the shared file ingestion, blacklist checking, and AI verification flow into reusable step-aware helpers while keeping the existing JSON endpoints (`POST /api/listings/verify-and-publish` and `POST /api/listings/{id}/reverify`) **100% backward-compatible**.
- Add streaming endpoints **`POST /api/listings/verify-and-publish-stream`** and **`POST /api/listings/{id}/reverify-stream`** returning `StreamingResponse(..., media_type="application/x-ndjson")` that emit real progress milestones as each actual stage executes:
  1. `15%` — **Security & Blacklist Check:** Validating image bytes, hashing photos, and checking `blacklist_registry`.
  2. `35%` — **Walkthrough Video & Proof Code:** Inspecting `>=10s` video upload & `ZA-XXXX` challenge code *(or noting video skipped)*.
  3. `60%` — **Property Photo Vision Audit:** Scanning uploaded property images for real-estate authenticity, room/land match, watermarks, and wall-dispute warnings.
  4. `80%` — **Document OCR & Bank Match:** Checking ownership documents and verifying payout recipient name alignment.
  5. `92%` — **LGA Price & Flood Benchmark:** Comparing asking price against area benchmarks and flood risk.
  6. `100%` — **Completed:** Returning the saved `Listing` payload (`public` or `landlord_only`) or structured error payload (`403` blacklist hit).

*(To enable granular step callbacks cleanly without breaking `verify_listing`, add an optional `on_progress: Optional[Callable[[str, str, int], None]] = None` hook in `ai_engine.verify_listing`, or run `ai_engine` stages with thread/async queue bridging in `main.py` so real backend checkpoints stream instantaneously to the browser.)*

### Frontend (`frontend/src/lib/api.ts` & `frontend/src/app/landlord/page.tsx`)
- Add `verifyAndPublishListingStream(formData, onStage)` and `reverifyListingStream(listingId, formData, onStage)` reading streamed NDJSON lines incrementally via `response.body.getReader()`.
- Replace `"Auditing..."` with an animated **Verification Progress Panel** showing:
  - Smooth percentage progress bar (`0% → 100%`).
  - Live vertical checklist of the 5–6 verification steps (`Completed ✓`, `In Progress ◌`, `Pending •`) updating as each stage arrives from the backend—used in both **Step 3 Publish** and **Manage Properties → Fix & Re-Verify**.

---

## 4. Verification Plan
- **Backend (`unittest`):** Add a test in `backend/tests/test_engine.py` consuming `verify-and-publish-stream` / progress hook to verify all progress stages emit in order (`blacklist` → `video` → `photos` → `documents` → `pricing` → `complete`) and end with a persisted `Listing`.
- **Frontend:** Verify `npm install naija-state-local-government`, `tsc --noEmit`, `npm run lint` (`0` errors), and `npm run build`.
- **Archive & Log:** Save `landlord_ux_upgrade_plan.md` into `plans/` and append chronological Entry 25 to `process.md`.
