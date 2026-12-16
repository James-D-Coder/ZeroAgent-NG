# ZeroAgent NG — AI-Verified Direct Housing, Rent-to-Fix & Land PWA

**ZeroAgent NG** eliminates middleman agent markups (15%–25%), non-refundable inspection fee traps, and land/property impersonation scams across **Calabar / Cross River State**, **Lagos**, and **Nigeria** using multimodal AI verification, Pidgin voice-to-listing intake, anti-impersonation blacklists, and neighborhood price benchmarks.

- **Team (Solo Project):** **James Babajide** (`James-D-Coder`)
- **Live Frontend PWA:** https://zero-agent-ng.vercel.app
- **Live FastAPI Backend:** https://zeroagent-ng.onrender.com

---

## Features Built During the Sprint

1. **Buyer Direct Marketplace (`/` & `/impact`):**
   - Natural-language **English & Nigerian Pidgin Smart Search** (`"cheap self-con near UNICAL under 250k"`, `"dry plot Akpabuyo"`).
   - Dynamic state & deal filtering (`Rent`, `Buy Land`, `Rent-to-Fix`, `Buy House`) plus English/Pidgin toggle and saved favorites.
   - Multi-photo gallery carousel, **>=10-second walkthrough video player**, interactive **Trust Audit** accordions, **Verified Payout Recipient** safety banner, and downloadable **Direct Tenancy / Sale Memorandums** (`.txt` and Print/Save PDF).
   - **Localized Nigerian Benchmarks (`/impact`):** Neighborhood price bounds, typical agent-fee percentages (15%–20%), flood/drainage risk notes across Cross River (`Goldie/UNICAL`, `Marian/State Housing`, `Ikot Ansa/Eight Miles`, `Akpabuyo`, `Odukpani`), Lagos (`Ikorodu`, `Epe`, `Ajah`), and nationwide fallback benchmarks.
2. **Strict Multi-Stage AI Verification & Private Policy Hold Engine:**
   - **Gate 0 Multimodal Photo & OCR Inspection:** Rejects unrelated non-property photos (`POL-01`), screenshots/watermarks/duplicates (`POL-02`), document owner/location mismatches (`POL-03`), upfront inspection fee demands (`POL-04`), bait pricing/wall dispute signs (`POL-05`), bank payout name mismatches (`POL-06`), and buyer fraud reports (`POL-07`).
   - Failed uploads never go public; they stay privately inside the landlord's dashboard with exact policy codes and a **Fix & Re-Verify** workflow.
   - **Live NDJSON Verification Streaming:** Real-time milestone progress (`blacklist` → `video` → `photos` → `documents & bank match` → `benchmarks` → `complete`) during upload and re-verification.
3. **Authenticated Multi-Seller Landlord Portal (`/landlord` & `/list-property`):**
   - Per-seller accounts (`PBKDF2-SHA256` + signed Bearer tokens + 1-click Demo Seller option `demo.seller@zeroagent.ng`) with strict `owner_id` isolation (`HTTP 403` across accounts).
   - Onboarding-vs-publishing separation: landlords can sign in, save auto-persisted drafts (`localStorage`), use **Pidgin Voice-to-Listing + AI Vacancy-Loss Pricing Coach**, select from **all 36 Nigerian States + FCT & all 774 LGAs** (`naija-state-local-government`), and track Live, Policy Hold, and Closed (`closed_at`) portfolio deals.
4. **Anti-Impersonation & Permanent Fraud Blacklist (`/admin`):**
   - Single-use **`ZA-XXXX` walkthrough video challenge codes**, payout bank holder locking, hashed Gov ID/account protection, buyer **"Report Fraud / Fee Trap"** (2-report auto-quarantine), tombstone seller bans (`account_status = "banned_fraud"`), multi-signal `blacklist_registry` (`email`, `+234` phone, hashed ID/bank, perceptual `photo_hashes`), and key-gated `/admin` moderation console.
5. **Buyer-Scoped Google One Tap & Installable PWA:**
   - Google Identity Services (`FedCM`) buyer sign-in isolated from Seller Portal access, plus installable offline-resilient PWA (`manifest.webmanifest` + `/sw.js`).

---

## AI Tools Used

- **Google Gemini API (`google-genai` SDK):** Multimodal inspection of property photos (subject detection, wall dispute signs, watermarks, condition grading) and ID/title document OCR extraction; Pidgin/English voice-to-listing structurer; natural-language search parsing; Direct Agreement & repair-offset drafting.
- **Antigravity (Google Deepmind AI Coding Assistant):** Full-stack architecture, UI/UX prototyping & refactoring, backend security/blacklist engineering, unit test generation, and chronological engineering logging (`process.md`).
- **AI Image Generation (`image-generator`):** Generated realistic showcase photography for seeded Calabar & Lagos properties.

---

## Tech Stack

- **Frontend:** Next.js `16.5.2` (App Router, Turbopack), React `19.3.1`, TypeScript, Tailwind CSS `4.3.3`, `lucide-react`, `naija-state-local-government`, Google Identity Services (FedCM), Web Speech API, PWA Service Worker (`/sw.js`).
- **Backend:** Python `3.14`, FastAPI, Uvicorn, Pydantic v2, `google-genai`, `google-auth`, Pillow (image integrity + `8x8` `ahash` / `SHA-256` deduplication), `requests`, NDJSON `StreamingResponse`, stdlib `pbkdf2_hmac` + HMAC-SHA256 tokens.
- **Database & Storage:** Supabase Postgres (`listings`, `sellers`, `blacklist_registry`, `fraud_evidence_logs` with RLS) + Supabase Storage (`property-media`) with automatic local JSON/disk fallback.
- **Hosting:** Vercel (Frontend) + Render (Backend).

---

## How to Run Locally

### 1. Optional Database Setup (Supabase)
Run [`supabase_schema.sql`](./supabase_schema.sql) in your Supabase **SQL Editor** and create a public Storage bucket named `property-media`. *(Optional: if omitted, the backend runs automatically with local JSON/file storage fallback.)*

### 2. Start the FastAPI Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env   # Add GEMINI_API_KEY, GEMINI_MODEL, AUTH_SECRET, ADMIN_SECRET, and optional SUPABASE_* / GOOGLE_CLIENT_ID
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Run backend unit tests:
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

### 3. Start the Next.js PWA Frontend
```powershell
cd frontend
npm install
# Optional: set NEXT_PUBLIC_API_URL=http://localhost:8000 and NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env.local
npm run dev
```

Open **http://localhost:3000** in Chrome or Edge.
