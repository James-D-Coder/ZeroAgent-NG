# Process & Decision Log — ZeroAgent NG

> **Log Policy (Append-Only):** Do not override or delete historical entries in this file. Every feature, architectural decision, pivot, update, and verification result is recorded chronologically and appended as the project evolves so anyone can trace how decisions were made from start to finish.

---

## Entry 01 — Problem Discovery & Competition Ideation
- **Date/Time:** 2026-12-15 17:03 (+01:00)
- **Goal:** Design a competition-winning AI solution buildable within 2 days (48 hours) that delivers tangible value to Nigerians, with strong relevance to **Cross River State**.
- **Initial Candidates Evaluated:**
  1. **AgroGuard CRS:** Multimodal cocoa & cassava disease doctor + Pidgin voice advisor.
  2. **NairaShield:** Fake bank transfer alert detector + Pidgin MSME bookkeeping.
  3. **VisitCRS AI:** Smart Calabar/Cross River tourism, heritage & Carnival concierge.
  4. **MamaCare / VillageDoc:** Low-bandwidth rural maternal & symptom triage.
- **Decision:** Evaluated options against two constraints: 48-hour build feasibility and judge impact.

---

## Entry 02 — Domain Accuracy Audit & Strategic Pivot Away from Agriculture
- **Date/Time:** 2026-12-15 17:10 (+01:00)
- **Question Raised:** What assurance (%) exists that an agricultural vision backend would be accurate enough if the builder is not an agronomist?
- **Engineering Assessment:**
  - Software/API robustness in 48 hours: ~90%–95%.
  - Raw general-purpose Vision-Language Model accuracy on messy farm photos: ~60%–75% (higher on textbook cases, lower on early-stage/nutrient look-alikes), with risk of hallucinated pesticide dosages.
  - Even with RAG over IITA/CRIN manuals and confidence gating (~80%–88% on narrow crops), defending agronomic edge cases to domain-expert judges carries credibility risk for a non-agronomist.
- **Decision:** Keep the domain aligned with lived Nigerian expertise so 100% of AI logic and outputs can be verified directly by the builder.

---

## Entry 03 — Domain Pivot to Zero-Agent Accommodation, Distress/Scrap Houses & Land
- **Date/Time:** 2026-12-15 17:11 (+01:00)
- **New Direction:** Direct housing and land marketplace across the state—covering cheap rentals, distress/scrap houses, and land—uploaded directly by landlords without middleman agents.
- **Critical Hackathon Filter Applied:**
  - *Risk Identified:* A simple "landlord uploads house without agents" website is a CRUD classifieds app (like Jiji), **not** an AI competition winner.
  - *Decision:* Make AI the **trust, verification, pricing, and fraud-prevention engine** that replaces what traditional agents and surveyors charge 15%–25% fees for:
    1. **Snap & Voice Listing Intake (Pidgin + English)** for non-technical landlords.
    2. **2-Tier AI Trust & Fraud Shield** (Photo authenticity + wall-warning scan + Document OCR cross-check + LGA price anomaly check).
    3. **Scrap-to-Value / Rent-to-Fix Estimator** (repair checklist + rent-offset calculation for cheap/fixer-upper houses).
    4. **Direct Agreement & Due-Diligence Checklist Generator** (Plain English + Pidgin summary).

---

## Entry 04 — Stack Selection & API Architecture
- **Date/Time:** 2026-12-15 17:18 (+01:00)
- **Tech Stack Decision:** **Next.js (Frontend)** + **FastAPI (Backend)** + **Google Gemini API (`google-genai`)**.
- **Environment Verified:** Node.js `v26.7.0`, npm `11.19.0`, Python `3.14.2` present on workstation.
- **Security & Reliability Decision:**
  - Store `GEMINI_API_KEY` exclusively on the FastAPI backend via `.env` (never exposed in Next.js client code; `.env.example` committed as template).
  - Build a deterministic Nigerian NLP/rule **smart fallback** inside `ai_engine.py` so every feature functions reliably during live demos even if API quota/connectivity fluctuates.

---

## Entry 05 — Property Verification Criteria & Honest 2-Tier Trust Model
- **Date/Time:** 2026-12-15 17:22 (+01:00)
- **Question Raised:** What proves a house or land listing in Nigeria / Cross River State is genuinely verified?
- **Verification Pillars Mapped:**
  1. **Title & Legal Proof:** Certificate of Occupancy (C of O), Registered Deed of Assignment / Governor's Consent, Registered Survey Plan (with beacon numbers/coordinates), Building Plan Approval, Community/Family Excision + Receipt, Letters of Administration/Probate (inherited property), PHED/IKEDC utility bills.
  2. **Seller Identity & Ownership Chain:** NIN/Government ID matching the owner name on the Deed/C of O/Utility Bill.
  3. **Physical & Anti-Scam Signals:** Authentic unwatermarked photos, no painted *"THIS HOUSE IS NOT FOR SALE / IN DISPUTE"* or demolition `"X"` wall marks, and realistic pricing vs. neighborhood benchmarks.
  4. **Registry Charting:** State Ministry of Lands / CRISLA Survey Plan charting (human/registry step).
- **Decision (Honesty Guardrail):** Because no public Cross River/Lagos land registry API exists for a 48-hour build, implement an explicit **2-Tier Verification Model**:
  - **Tier 1 (`AI Pre-Screened`):** Instant automated Gemini/rule audit of document name/address consistency, photo authenticity/dispute marks, and price/flood anomalies (`0–100` Trust Score).
  - **Tier 2 (`Registry & Physically Verified`):** Reserved for properties with charted Survey Plans / C of O verified against acquisition/dispute records, plus explicit `High Scam Risk — Quarantined` blocking for red-flag bait listings.

---

## Entry 06 — Geographic Expansion (Cross River + Lagos + Nigeria) & Supply Economics
- **Date/Time:** 2026-12-15 20:29 (+01:00)
- **Scope Update:** Expanded from Cross River-only to **Nigeria-wide**, anchored by **Cross River** (Calabar South, Calabar Municipal, Akpabuyo, Odukpani, Ikom) and **Lagos** (Ikorodu, Epe, Alimosho, Yaba/Surulere, Ajah/Sangotedo) plus extensible national benchmarks (FCT Abuja, Rivers).
- **Supply & Affordability Decisions (How to get landlords & lower prices without charity):**
  1. **Eliminate the 15%–25% Agent/Legal/Inspection Tax:** Cuts total tenant/buyer upfront move-in cost immediately without reducing landlord take-home rent.
  2. **Vacancy-Loss Coaching:** AI compares months of empty vacancy at inflated prices against faster cash liquidity at fair/distress pricing.
  3. **Rent-to-Fix Model for Scrap/Uncompleted Homes:** AI estimates repair cost from photos/disclosures and drafts a receipt-backed rent-offset clause.
  4. **Flat-Bounty Verification Scouts:** Replace commission agents with local youth/NYSC scouts earning a small flat upload bounty strictly to capture live photos and owner IDs.

---

## Entry 07 — PWA Architecture Decision & Full-Stack Implementation
- **Date/Time:** 2026-12-15 20:49 – 21:20 (+01:00)
- **Platform Update:** User specified building as a **Progressive Web App (PWA)** for mobile-first installability and low-bandwidth Nigerian 2G/3G resilience.
- **Implemented Modules:**
  - **Backend (`backend/`):**
    - `app/models.py`: Pydantic v2 schemas for listings, verification audits, draft analysis, smart search, and agreement generation.
    - `app/data/nigeria_benchmarks.py`: Localized LGA rent/land price ranges, typical agent/legal cuts, flood risk levels, and accepted document types.
    - `app/data/seed_listings.py`: 6 seeded demo scenarios (including Calabar Rent-to-Fix, Akpabuyo/Epe cheap land, Ikorodu/Marian direct flats, and 1 quarantined Ajah scam trap) + local SVG property cards in `uploads/samples/`.
    - `app/services/ai_engine.py`: Gemini `google-genai` multimodal client + deterministic smart fallback + auditable trust score calculator.
    - `app/storage.py`: Thread-safe JSON listing persistence (`data/listings.json`) + uploaded photo storage.
    - `app/main.py`: FastAPI REST endpoints (`/api/health`, `/api/benchmarks`, `/api/listings`, `/api/listings/analyze-draft`, `/api/listings/search`, `/api/listings/verify-and-publish`, `/api/agreements/generate`).
  - **Frontend PWA (`frontend/`):**
    - `public/manifest.webmanifest`, `public/sw.js` (network-first API caching + app-shell caching), Pillow-generated `public/icons/icon-192.png` & `icon-512.png`, `src/components/PwaRegister.tsx` (install prompt + offline banner).
    - `src/app/page.tsx`: Marketplace explorer, Pidgin/English AI search, state/deal filters, quarantined scam toggle, and `ListingDetailModal.tsx` (trust audit breakdown, scrap repair card, direct agreement generator).
    - `src/app/list-property/page.tsx`: Landlord Snap & Voice (Web Speech API) intake, 3 one-click competition demo presets, photo/document upload, and live verification publishing.
    - `src/app/impact/page.tsx`: Cross River & Lagos affordability benchmark explorer and 4-pillar supply/scout model.

---

## Entry 08 — Brand Name Update: VeriShelter NG → ZeroAgent NG
- **Date/Time:** 2026-12-15 21:44 (+01:00)
- **Decision:** Renamed the product from **VeriShelter NG** to **ZeroAgent NG** per user feedback so the core value proposition (*zero middleman agents*) is immediately obvious on first glance.
- **Updates Applied:** Rebranded FastAPI service metadata, seeded SVG badges/scam text, AI engine system prompts, PWA `manifest.webmanifest`, service worker cache names, `Navbar`, `PwaRegister`, `ListingDetailModal`, `layout.tsx` metadata, and `README.md`.

---

## Entry 09 — Verification, Dependency Recovery & Final Build Checks
- **Date/Time:** 2026-12-15 21:47 – 22:20 (+01:00)
- **Issues Encountered & Resolved:**
  - An earlier cancelled `create-next-app` installation left truncated/corrupted `caniuse-lite` and `@next/swc-win32-x64-msvc` packages inside `frontend/node_modules/`.
  - Cleaned npm cache, reinstalled `caniuse-lite` and `@next/swc-win32-x64-msvc@16.5.2`, and verified clean compilation.
- **Verified Outcomes:**
  - **Backend Unit Tests (`backend/tests/test_engine.py`):** 4/4 tests passed (`test_seed_listings_present`, `test_draft_analysis_pidgin_scrap`, `test_scam_quarantine_on_mismatch_and_upfront_fee`, `test_smart_search_and_agreement`).
  - **Frontend TypeScript (`tsc --noEmit`):** Exited `0` with zero type errors.
  - **Frontend Production Build (`npm run build`):** Exited `0` (`/`, `/impact`, `/list-property` compiled and prerendered cleanly).
  - **Live End-to-End HTTP Check:** Verified FastAPI (`:8000`) `/api/health`, `/api/listings`, `/api/benchmarks` and Next.js (`:3000`) `/`, `/manifest.webmanifest`, `/sw.js` all returned `HTTP 200`.
  - Added `start_dev.ps1` and `README.md` for one-step local launch.

---

## Entry 10 — Process Documentation & Global Antigravity Rule Added
- **Date/Time:** 2026-12-15 22:36 (+01:00)
- **Decision:** Created this append-only `process.md` capturing the full lifecycle of **ZeroAgent NG** and appended a permanent global Antigravity rule to `C:\Users\HOME\.gemini\config\GEMINI.md` (preserving all existing rules) requiring append-only `process.md` decision tracking across builds.

---

## Entry 11 — Added Root `.gitignore` Before GitHub Push
- **Date/Time:** 2026-12-15 23:21 (+01:00)
- **Reason:** Discovered no root `.gitignore` existed in the project root while troubleshooting GitHub push, risking accidental tracking of `backend/.venv/`, `.env` files, and runtime `backend/data/listings.json`.
- **Action:** Created root `.gitignore` excluding virtual environments, `.env*` secrets (while preserving `.env.example`), `node_modules/`, `.next/`, and runtime uploads while keeping seeded sample assets.

---

## Entry 12 — Live Cloud Deployment & Production Connection Verified
- **Date/Time:** 2026-12-16 01:40 (+01:00)
- **Deployment:** Backend deployed on Render (`https://zeroagent-ng.onrender.com`, using `uvicorn app.main:app --host 0.0.0.0 --port $PORT` with Root Directory `backend` and `GEMINI_API_KEY` active); Frontend deployed on Vercel (`https://zero-agent-ng.vercel.app`) linked via `NEXT_PUBLIC_API_URL`.
- **Verification:** Live site confirmed `Gemini Vision Active` and executed real search queries against the Render backend.

---

## Entry 13 — UI/UX Overhaul (Option A: Institutional Slate & Deep Forest)
- **Date/Time:** 2026-12-16 01:58 (+01:00)
- **Critique Addressed:** Live screenshot review revealed excessive narrative text ("stories"), 5 stacked horizontal bands above the fold, multi-color badge clutter, and overlapping baked-in SVG text + React pills that gave cards an ad-banner feel.
- **Design & Architectural Changes Applied (in `c:\Users\HOME\hackathon`):**
  - **Option A Palette & Motion (`globals.css`):** Adopted calm `#F8FAFC` / `#FFFFFF` surfaces, `#0F172A` slate typography, restrained `#0B4F3A` Deep Forest primary CTA, subtle keyframe animations (`fadeSlideUp`, `modalScaleIn`), and smooth CSS Grid-row collapsible accordions (`.accordion-panel`).
  - **Clean Seeded Illustrations (`backend/app/data/seed_listings.py`):** Stripped all baked-in text, badges, and boxes from the 6 generated SVG visuals so property thumbnails render cleanly without badge collisions.
  - **Professional Navigation & PWA Shell (`Navbar.tsx`, `PwaRegister.tsx`):** Replaced hackathon-style labels with real-estate category links (`All`, `Rent`, `Buy Land`, `Rent-to-Fix`, `Buy House`, `Market Index`), replaced the bulky AI badge with a subtle status dot, and moved the PWA install prompt out of the floating corner into the navbar.
  - **Minimalist Home Explorer & Airy Cards (`page.tsx`, `ListingCard.tsx`, `TrustBadge.tsx`):** Replaced the dark hero billboard and 4 stat cards on `/` with a light search header, unified Airbnb-style search pill, collapsible *"How verification works"* explainer, `English | Pidgin` toggle, and 4-line cards with a single glass Trust pill.
  - **Progressive Disclosure Modals & Wizard (`ListingDetailModal.tsx`, `list-property/page.tsx`, `impact/page.tsx`):** Split the detail modal into 3 tabs (`Overview`, `Trust Audit`, `Direct Agreement`) with collapsible audit accordions; converted Landlord Upload into a calm 3-step wizard with collapsible sample presets; moved full metrics and supply accordions cleanly into `Market Index` (`/impact`).
  - *(Note: Build/runtime testing deferred per user instruction to proceed step-by-step.)*

---

## Entry 14 — Fixed Vercel ESLint Build Blockers, Bumped PWA Cache, & Separated Landlord Portal
- **Date/Time:** 2026-12-16 02:14 (+01:00)
- **Root Cause Diagnosed:** Live Vercel site continued showing the pre-overhaul UI because `npm run lint` failed on React 19 `react-hooks/set-state-in-effect` rules in `src/app/page.tsx` and `src/components/PwaRegister.tsx`, blocking Vercel's deployment of commit `a05c417`.
- **Fixes Applied:**
  - Refactored `PwaRegister.tsx`, `Navbar.tsx`, and `page.tsx` to avoid synchronous `setState` calls inside `useEffect`, clearing all ESLint errors.
  - Bumped PWA service worker caches in `frontend/public/sw.js` (`zeroagent-shell-v2`, `zeroagent-api-v2`) so browsers automatically purge stale `v1` UI shells.
- **Role Separation Feature Added:**
  - **Backend (`models.py`, `storage.py`, `main.py`):** Added `status` (`"available"` | `"rented_or_sold"`), `PATCH /api/listings/{id}/status`, and `DELETE /api/listings/{id}`; default buyer queries filter out unavailable and quarantined properties.
  - **Frontend (`landlord/page.tsx`, `list-property/page.tsx`, `Navbar.tsx`):** Built dedicated **Landlord Portal** (`/landlord`, with `/list-property` alias) featuring `Upload Property` (3-step wizard) and `Manage Properties` (toggle Rented/Sold vs. Available, or delete with confirmation), while `/` serves strictly available listings to buyers and tenants.

---

## Entry 15 — Fixed Repo Git Author Email for Vercel Team Authorization
- **Date/Time:** 2026-12-16 02:21 (+01:00)
- **Root Cause:** Local Git config defaulted to `teestartaiwo121@gmail.com` (`Babajide-James`), causing Vercel's Git integration to block automatic deployments under `James-D-Coder`'s project (`babajide-james is not a member of this team`).
- **Fix Applied:** Configured repo-local `git config user.name "James-D-Coder"` and `git config user.email "teepeff121@gmail.com"` so commits map cleanly to the `James-D-Coder` Vercel & GitHub account.

---

## Entry 16 — Upgraded Visual Experience With Real Property Photography & Editorial Emerald Hero
- **Date/Time:** 2026-12-16 02:28 (+01:00)
- **User Critique Addressed:** The overly flat white header and identical triangle-house SVG clipart looked sterile and dead on arrival; additionally, the offline banner contradicted live `Gemini Live` connectivity.
- **Improvements Applied:**
  - **Photorealistic Local Assets (`frontend/public/images/listings/` & `seed_listings.py`):** Generated and optimized 5 distinct Nigerian property and surveyed-land photographs (`calabar-fixer.jpg`, `akpabuyo-land.jpg`, `ikorodu-flat.jpg`, `epe-land.jpg`, `marian-flat.jpg`), mapped cleanly in `api.ts` so both new and legacy sample paths render crisp photography via Vercel CDN.
  - **Compact Editorial Emerald Hero + Frosted Trust Card (`page.tsx`):** Restored brand warmth with a deep emerald-to-forest hero (`#042b20` → `#0b4f3a`), warm amber search CTA, frosted-glass Trust Guarantee panel, and an overlapping single-row 4-metric bar (`-mt-7`).
  - **Airbnb-Style Property Cards (`ListingCard.tsx`):** Added real photography, subtle gradient scrims, interactive `localStorage` bookmark hearts (`Saved` filter), and tailored bedroom/sqm + flood specs.
  - **Online State Sync (`PwaRegister.tsx`, `api.ts`, `sw.js`):** Dispatched `zeroagent:network-ok` on successful API responses to clear false offline banners and bumped service worker caches to `v3`.

---

## Entry 17 — Added `design/` Studio Prototype & `verification_accuracy_plan.md` Policy Spec
- **Date/Time:** 2026-12-16 02:39 (+01:00)
- **User Requests:**
  1. Never edit production app code until plans are presented and approved.
  2. Create a dedicated `design/` directory for visual UI/UX prototyping and modeling (Airbnb × Zillow × Cowrywise reference) before modifying React components.
  3. Save `verification_accuracy_plan.md` in project root incorporating the **Private Landlord Staging Policy**: instant AI verification saves uploads privately to the Landlord Portal (`/landlord`) if they fail real checks—never publishing them to public buyers—and surfaces exact AI failure reasons + Policy Codes (`POL-01`–`POL-05`) with a **Fix & Re-Verify** workflow.
- **Files Added:** `c:\Users\HOME\hackathon\verification_accuracy_plan.md`, `c:\Users\HOME\hackathon\design\README.md`, and `c:\Users\HOME\hackathon\design\zeroagent-ui-prototype.html` (no production backend/frontend code modified in this step).

---

## Entry 18 — Implemented 5-Layer AI Verification, Private Landlord Policy Hold, Dynamic States & `Buy House` Seed
- **Date/Time:** 2026-12-16 03:02 (+01:00)
- **Plan Approved:** `final_implementation_plan.md` approved by user, incorporating dynamic state growth (states appear in Buyer Search automatically as verified sellers add them).
- **Backend Changes:**
  - `models.py`, `storage.py`: Added `PolicyViolation`, `visibility` (`"public"` | `"landlord_only"`), `photo_hashes` (`SHA-256` + Pillow `ahash`), `find_duplicate_photo`, `replace_listing`, and strict `public` filtering on buyer routes.
  - `ai_engine.py`, `main.py`: Added Pillow image validation, labeled multimodal Gemini parts, Gate 0 real-estate subject & type enforcement (`POL-01`), screenshot/duplicate checks (`POL-02`), zero-cheat document evidence rules (`POL-03`), upfront-fee bans (`POL-04`), bait/dispute checks (`POL-05`), safe fallback capping, and `POST /api/listings/{id}/reverify` for **Fix & Re-Verify**.
  - `nigeria_benchmarks.py`, `seed_listings.py`: Added word-boundary benchmark matching (fixing `"epe"` false match inside `"Independence Layout"`) + nationwide state benchmark fallback and seeded `crs-ikotishie-006` (`Buy House` bungalow with `calabar-bungalow.jpg`) so every menu tab has live properties.
- **Frontend Changes:**
  - `page.tsx`, `types.ts`, `api.ts`: Buyer State dropdown populates dynamically from `available_states` in `/api/benchmarks` (so adding e.g. Enugu immediately unlocks Enugu in Buyer Search).
  - `landlord/page.tsx`: Supports entering any Nigerian state (`datalist` suggestions + free entry), displays **Hidden from Buyers · Action Required** badges with exact `[POL-XX]` reasons, and provides an inline **Fix & Re-Verify** uploader.
  - `impact/page.tsx`: Added the **ZeroAgent Organizational Enforcement Policy (`POL-01`–`POL-05`)** reference card.

---

## Entry 19 — Added Supabase Persistence, ≥10s Walkthrough Videos, Multi-Photo Gallery & Downloadable Memorandum
- **Date/Time:** 2026-12-16 03:15 (+01:00)
- **Plan Approved:** `media_supabase_memorandum_plan.md` approved by user.
- **Backend Changes:**
  - `storage.py`, `.env.example`, `supabase_schema.sql`: Added lightweight REST client for **Supabase Postgres (`listings` table) + Supabase Storage (`property-media` public bucket)** using `requests` (zero Python 3.14 dependency conflicts) with automatic local JSON fallback when Supabase env vars are unset.
  - `models.py`, `ai_engine.py`, `main.py`: Added `video_url`, `has_walkthrough_video`, `walkthrough_video` upload support (<=25 MB) on both `verify-and-publish` and `reverify`, and `+6` Trust Score bonus for verified walkthrough videos.
- **Frontend Changes:**
  - `landlord/page.tsx`: Added browser metadata duration verification (`<video>.duration >= 10s`, max `25 MB`) for walkthrough video uploads in Step 3 and Fix & Re-Verify.
  - `ListingCard.tsx` & `ListingDetailModal.tsx`: Added subtle `Video` card badge, interactive **Multi-Photo Gallery Carousel + Thumbnail Strip + Video Player** in the `Overview` tab, and **`Download .txt`** + **`Print / Save PDF`** export buttons for the Direct Memorandum.

---

## Entry 20 — Added Support for Supabase's New `sb_secret_` API Keys
- **Date/Time:** 2026-12-16 04:01 (+01:00)
- **Reason:** Supabase replaced legacy `service_role` JWTs with `sb_secret_...` keys in the primary API Keys view; PostgREST rejects non-JWT `sb_secret_...` tokens if passed inside `Authorization: Bearer`.
- **Fix Applied:** Updated `_SupabaseClient` in `backend/app/storage.py` to omit `Authorization: Bearer` for `sb_secret_...` keys (sending `apikey` only) while preserving `Authorization: Bearer` for legacy `eyJ...` `service_role` JWTs.

---

## Entry 21 — Multi-Seller Accounts, Ownership Isolation & Portfolio Sales Tracking
- **Date/Time:** 2026-12-16 10:29 (+01:00)
- **Plan Approved:** `seller_auth_plan.md` (Option A: FastAPI signed-token seller authentication backed by Supabase `sellers` table + local JSON fallback).
- **Architectural Decisions:**
  - Kept the Buyer Marketplace (`/`), search, benchmarks, and Direct Memorandum downloads completely frictionless (zero buyer login required) while gating the Landlord Portal (`/landlord`) behind per-seller authentication.
  - Built stdlib `pbkdf2_hmac` password hashing + HMAC-SHA256 Bearer tokens (`backend/app/services/auth.py`) with zero third-party crypto dependency risk on Python 3.14.
  - Added `public.sellers` table to `supabase_schema.sql` with automatic JSON fallback (`sellers.json`) and pre-seeded demo portfolio owner (`demo-seller-001` / `demo.seller@zeroagent.ng`) owning the 7 initial Calabar & Lagos properties.
  - Scoped `GET /api/landlord/listings` by `current_seller.id` and enforced `_assert_listing_owner` (`HTTP 403`) across upload, `reverify`, `status`, and `delete` endpoints; added `closed_at` timestamp tracking when marking deals `rented_or_sold`.
- **Frontend Updates:**
  - `frontend/src/lib/types.ts` & `frontend/src/lib/api.ts`: Added `SellerProfile`, `AuthResponse`, `owner_id`, `closed_at`, session token storage (`zeroagent_seller_token_v1`), `registerSeller`, `loginSeller`, `fetchCurrentSeller`, `fetchMyLandlordListings`, Bearer auth headers, and automatic `401` session clearing.
  - `frontend/src/app/landlord/page.tsx`: Added Sign In / Create Seller Account gate + 1-click Demo Seller launch, Seller Welcome Header + Policy Standing indicator + Sign Out, 4 portfolio KPIs (`Live Public`, `AI Policy Holds`, `Closed (Rented / Sold)`, `Portfolio Value`), `All` / `Live` / `Holds` / `Closed` filter pills, `closed_at` display on closed deals, and automatic pre-fill of landlord name/phone from the logged-in seller profile.
- **Verification Outcomes:**
  - `python -m unittest discover -s tests -v`: 8/8 tests passed (`OK`), including `test_seller_auth_isolation_and_sales_tracking` verifying registration, login, `demo-seller-001` scoping, `HTTP 403` cross-seller protection, and `closed_at` state transitions.
  - Frontend `tsc --noEmit`, `npm run lint` (0 errors, 4 pre-existing `@next/next/no-img-element` warnings), and `npm run build` succeeded cleanly.

---

## Entry 22 — Anti-Impersonation Permanent Blacklist & Buyer-Scoped Google One Tap
- **Date/Time:** 2026-12-16 11:14 (+01:00)
- **Plans Implemented:** `anti_fraud_blacklist_plan.md` + Buyer-scoped `google_one_tap_plan.md` (separating low-friction Buyer One Tap from strict multi-metric Seller verification while allowing newly onboarded landlords into `/landlord` before publishing).
- **Anti-Fraud & Blacklist Architecture (`backend/` + `supabase_schema.sql`):**
  - Added `public.blacklist_registry` and `public.fraud_evidence_logs` tables (with RLS enabled) and `ADMIN_SECRET` / `GOOGLE_CLIENT_ID` configuration to `supabase_schema.sql`, `backend/.env.example`, and `backend/requirements.txt` (`google-auth>=2.35.0`, `requests>=2.31.0`).
  - Added tombstone banning (`account_status = "banned_fraud"`, never deleting offender records), multi-signal SHA-256 hashing (`normalize_phone`, `hash_sensitive_identifier`, perceptual `photo_hashes`), single-use `ZA-XXXX` walkthrough challenge codes (`GET /api/landlord/challenge-code`), and bank payout holder validation (`POL-06_BANK_HOLDER_MISMATCH` in `ai_engine.py`).
  - Added buyer fraud reporting (`POST /api/fraud/report`) with reporter deduplication and automatic listing quarantine (`POL-07_BUYER_FRAUD_REPORTS`) + seller suspension (`suspended_review`) at 2+ independent reports, plus Admin moderation endpoints (`GET /api/admin/fraud-queue`, `POST /api/admin/ban-seller/{seller_id}`, `POST /api/admin/clear-seller/{seller_id}`).
  - Enforced blacklist gates in `POST /api/auth/register`, `get_current_seller` (instant token revocation on ban), `verify-and-publish`, and `reverify`.
- **Buyer-Scoped Google One Tap (`backend/` + `frontend/`):**
  - Added `POST /api/auth/google` and `GET /api/auth/buyer/me` issuing isolated `role: "buyer"` tokens (`google.oauth2.id_token.verify_oauth2_token`) that cannot unlock `/landlord`.
  - Created `frontend/src/components/GoogleOneTap.tsx` (wired globally in `layout.tsx` on public routes only, dormant when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is unset) and added a compact signed-in buyer badge + sign-out in `Navbar.tsx`.
- **Landlord, Buyer Modal & Admin UI:**
  - Updated `frontend/src/app/landlord/page.tsx` with onboarding-vs-publish status indicators, Step 3 `ZA-XXXX` video challenge code, and bank holder + hashed account/ID lock fields.
  - Updated `frontend/src/components/ListingDetailModal.tsx` with Verified Payout Recipient + zero-inspection-fee warning, Google buyer name/email pre-fill, and a `"Report Fraud / Fee Trap"` submission form.
  - Created `frontend/src/app/admin/page.tsx` (`X-Admin-Key` moderator console) for reviewing buyer reports and permanently blacklisting offending sellers.
- **Verification Outcomes:**
  - Isolated `test_engine.py` `setUp()` from production `SUPABASE_URL` / `GEMINI_API_KEY` env vars and removed a leaked test listing from Supabase.
  - `python -m unittest discover -s tests -v`: **9/9 tests passed (`OK` in 5.2s)**, verifying bank mismatch hold, 2-report auto-quarantine, permanent ban + instant token revocation, `+234`/`080` phone & stolen photo-hash blocking, and Buyer-vs-Seller token isolation.
  - Frontend `tsc --noEmit`, `npm run lint` (0 errors, 4 pre-existing `<img>` warnings), and `npm run build` passed across `/`, `/admin`, `/impact`, `/landlord`, and `/list-property`.

---

## Entry 23 — Consolidated Project Implementation Roadmap (`IMPLEMENT.md`) & Revenue Strategy
- **Date/Time:** 2026-12-16 11:16 (+01:00)
- **Action:** Consolidated all 7 architectural & implementation plans into a single root document (`IMPLEMENT.md`) alongside ZeroAgent NG's offline-safe post-connection follow-through workflow and 5 legitimate seller-side monetization streams.

---

## Entry 24 — Refactored Plans Into Dedicated `plans/` Directory
- **Date/Time:** 2026-12-16 11:20 (+01:00)
- **Reason:** User prefers individual readable `.md` plan files grouped cleanly inside a dedicated folder rather than a single merged `IMPLEMENT.md`.
- **Change:** Removed `IMPLEMENT.md` from project root and copied all 7 individual implementation plan files (`implementation_plan.md`, `verification_accuracy_plan.md`, `final_implementation_plan.md`, `media_supabase_memorandum_plan.md`, `seller_auth_plan.md`, `google_one_tap_plan.md`, `anti_fraud_blacklist_plan.md`) into `plans/`.

---

## Entry 25 — Landlord Draft Persistence, All 774 LGAs Picker & Live Verification Pipeline Streaming
- **Date/Time:** 2026-12-16 16:17 (+01:00)
- **Plan Approved:** `landlord_ux_upgrade_plan.md` (archived in `plans/landlord_ux_upgrade_plan.md`).
- **Location Picker Upgrade:**
  - Installed `naija-state-local-government` (`v1.1.2`) and added `frontend/src/lib/nigeriaLocations.ts` + `frontend/src/types/naija-state-local-government.d.ts` supporting all 36 states + `FCT Abuja` and all 774 LGAs with `resolveMatchingLga()` normalization.
  - Replaced free-text State/LGA inputs in `frontend/src/app/landlord/page.tsx` with dependent `<select>` dropdowns.
- **Per-Seller Draft Persistence:**
  - Added automatic + manual draft persistence (`zeroagent_landlord_draft_v1_<seller.id>`) in `frontend/src/app/landlord/page.tsx` with `Save Draft`, `Discard Draft`, restored-draft Step 3 media reminder, and automatic clear after publish.
- **Live NDJSON Verification Progression:**
  - Added `on_progress` hooks in `backend/app/services/ai_engine.py` and streaming endpoints `POST /api/listings/verify-and-publish-stream` + `POST /api/listings/{listing_id}/reverify-stream` (`StreamingResponse`, `application/x-ndjson`) in `backend/app/main.py` using `asyncio.Queue` + `run_in_executor`.
  - Added `verifyAndPublishListingStream` and `reverifyListingStream` in `frontend/src/lib/api.ts` and `<VerificationPipelinePanel />` in `frontend/src/app/landlord/page.tsx` showing live progression across blacklist → video → photos → documents → benchmarks → completion.
- **Verification Outcomes:**
  - `python -m unittest discover -s tests -v`: **10/10 tests passed (`OK` in 6.145s)** including `test_streaming_verification_progress_events`.
  - Frontend `tsc --noEmit`, `npm run lint` (0 errors, 4 pre-existing `<img>` warnings), and `npm run build` passed across `/`, `/admin`, `/impact`, `/landlord`, and `/list-property`.

---

## Entry 26 — Updated `README.md` & Phase 1 Submission Readiness
- **Date/Time:** 2026-12-16 21:33 (+01:00)
- **Action:** Updated root `README.md` with full sprint features, solo team attribution (James Babajide), AI tools used, full tech stack, and local/Supabase run instructions for Phase 1 submission.

---

## Entry 27 — Fixed Missing `description` Validation Crash on Manual Landlord Flow
- **Date/Time:** 2026-12-16 22:24 (+01:00)
- **Root Cause:** Selecting "Fill manually instead" on Step 1 skipped `rawInput`, and Step 2 lacked a `Property Description` field, so submitting `description || rawInput` sent an empty string and triggered FastAPI `422` (`body.description: Field required`).
- **Fixes Applied:**
  - `frontend/src/app/landlord/page.tsx`: Added an explicit `Property Description *` textarea on Step 2 and ensured `handlePublish` sends a safe non-empty fallback for `description` and `neighborhood`.
  - `frontend/src/lib/api.ts`: Updated `parseErrorAndHandleAuth` to format FastAPI `422` error arrays cleanly instead of leaking raw JSON strings.
  - `backend/app/main.py`: Defaulted `description`, `lga`, and `neighborhood` form fields safely on `verify-and-publish` and `verify-and-publish-stream` with clean server-side fallbacks.
- **Verification Outcomes:** Backend `10/10 OK`; frontend `tsc --noEmit`, `npm run lint` (0 errors, 4 pre-existing `<img>` warnings), and `npm run build` passed.
