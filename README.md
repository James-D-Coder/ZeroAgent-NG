# ZeroAgent NG — AI-Verified Direct Housing, Rent-to-Fix & Land PWA

**ZeroAgent NG** eliminates middleman agent fees (15%–25%), fake inspection traps, and unverified land scams across **Cross River State**, **Lagos**, and **Nigeria** using multimodal AI document/photo verification, Pidgin voice-to-listing intake, and localized neighborhood price benchmarks.

## Architecture
- **`backend/` (FastAPI + Google `google-genai` SDK + Pydantic)**
  - **Snap & Pidgin Voice-to-Listing (`/api/listings/analyze-draft`)**: Converts raw Pidgin/English landlord notes into structured listings with vacancy-loss coaching and Scrap/Rent-to-Fix repair estimates.
  - **2-Tier AI Verification & Trust Engine (`/api/listings/verify-and-publish`)**: Audits uploaded property photos (watermarks, wall dispute markings, condition) + title/utility documents (NIN, Deed, C of O, Registered Survey Plan, PHED/IKEDC bill) + Cross River/Lagos LGA price & flood benchmarks.
  - **Smart Search (`/api/listings/search`)**: Natural-language English/Pidgin matching.
  - **Direct Agreement Generator (`/api/agreements/generate`)**: Generates zero-agent Tenancy / Rent-to-Fix / Land Purchase Memoranda in English + Pidgin + Due-Diligence Checklist.
- **`frontend/` (Next.js App Router + Tailwind CSS + PWA)**
  - Installable **Progressive Web App** (`manifest.webmanifest` + Service Worker `/sw.js` + offline cache fallback for 2G/3G resilience).
  - Live marketplace explorer, Landlord Snap/Voice upload with 3 one-click competition demo presets, and Cross River & Lagos benchmark explorer.

## Quick Start

### 1. Start the FastAPI Backend
```powershell
cd backend
copy .env.example .env   # Paste your Gemini API key into GEMINI_API_KEY= (optional: smart fallback works without a key too)
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Start the Next.js PWA Frontend
```powershell
cd frontend
npm run dev
```
Open **http://localhost:3000** in Chrome or Edge (you can also click **Install ZeroAgent PWA** in the browser/app).
