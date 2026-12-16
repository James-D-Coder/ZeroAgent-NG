# Enhancement Plan — Supabase Persistence, ≥10s Video Walkthroughs, Full Photo Gallery & Downloadable Memorandum

**Status:** Proposal awaiting user approval (no code edited yet).  
**Target Workspace:** `c:\Users\HOME\hackathon`

---

## 1. Why These 4 Additions Make ZeroAgent NG Competition-Proof

1. **Supabase Database + Media Storage (`listings` table + `property-media` bucket):**
   * Render's free tier wipes local files (`backend/data/listings.json` & `backend/uploads/`) whenever the service sleeps or redeploys.
   * Moving storage to **Supabase Postgres + Supabase Storage** ensures every uploaded house, land listing, multi-photo set, and walkthrough video persists permanently across restarts and loads via fast CDN URLs.
   * **Zero-downtime fallback:** Keep local JSON `ListingStore` as automatic fallback if `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are not set (so local unit tests and offline dev never break).
2. **≥10-Second Property Walkthrough Video:**
   * A continuous 10+ second video walkthrough is far harder for scammers to fake than static photos.
   * Frontend validates `<video>.duration >= 10` seconds (and file size `<= 25 MB` for Nigerian mobile networks) before upload.
   * Backend uploads the video to Supabase Storage, runs optional Gemini multimodal video sanity verification when small enough, awards a **Trust Score bonus** + **`Video Walkthrough`** badge, and stores `video_url` on `Listing`.
3. **Full Multi-Photo Gallery + Video Player in Buyer Modal (`ListingDetailModal.tsx`):**
   * Currently, `ListingDetailModal.tsx` only displays `listing.image_urls[0]`.
   * Upgrade the `Overview` tab with a clean **image carousel (Previous/Next + clickable thumbnail strip)** across all `listing.image_urls` plus an inline **Video Walkthrough** tab/player when `video_url` exists.
4. **Downloadable & Printable Direct Memorandum (`ListingDetailModal.tsx`):**
   * Add **Print / Save as PDF** (clean formatted legal-style print view using `window.print()` / printable HTML window—zero heavy PDF libraries, works offline) and **Download `.txt`** right beside the existing `Copy` button.

---

## 2. Exact Files & Changes Planned

### Backend (`backend/`)
1. **`backend/requirements.txt`:** Add `supabase>=2.10.0` (or lightweight `httpx` REST calls—`supabase` / `httpx` works cleanly on Python 3.14; we'll verify install cleanly).
2. **`backend/.env.example`:** Document `SUPABASE_URL=`, `SUPABASE_SERVICE_ROLE_KEY=`, and `SUPABASE_BUCKET=property-media`.
3. **`backend/app/models.py`:** Add `video_url: Optional[str] = None` to `Listing` and `has_walkthrough_video: bool = False` to `PhotoAudit`.
4. **`backend/app/storage.py`:**
   * Add a `SupabaseStore` adapter (auto-selected when `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` are present) using a single JSONB-backed `listings` table (`id`, `payload`, `created_at`) + `property-media` public Storage bucket for photos & videos.
   * Auto-seed the 7 curated listings if the Supabase `listings` table is empty.
5. **`backend/app/services/ai_engine.py` & `backend/app/main.py`:**
   * Accept optional `walkthrough_video: Optional[UploadFile]` on `verify-and-publish` and `reverify`.
   * Validate video MIME/size, save to Storage (`save_media`), and add a **Video Walkthrough Verified (`+6` trust bonus)** flag—or encourage it cleanly in `next_verification_step` when missing.
   * Store all uploaded photo URLs in `image_urls` cleanly.

### Frontend (`frontend/`)
1. **`frontend/src/lib/types.ts`:** Add `video_url?: string | null` and `has_walkthrough_video?: boolean`.
2. **`frontend/src/app/landlord/page.tsx`:**
   * Add a **Walkthrough Video (≥10s recommended)** uploader in Step 3 (and in Fix & Re-Verify) with instant client-side duration verification (`video.onloadedmetadata`: rejects clips `< 10` seconds with a clear message: *"Video must be at least 10 seconds to prove a real walkthrough"*).
3. **`frontend/src/components/ListingDetailModal.tsx`:**
   * Replace the single `<img>` in `Overview` with an interactive **Photo Gallery + Thumbnail Strip + Video Walkthrough Player** (and `"1 / N photos"` badge).
   * Add **`Save / Print PDF`** and **`Download .txt`** buttons in the `Direct Agreement` tab containing the full Memorandum, Pidgin summary, Trust Score reference, and Due-Diligence Checklist.

---

## 3. One-Time Supabase Setup You Will Do (Takes ~3 Minutes)
Once approved and implemented, I will give you the exact 5-line SQL to paste into **Supabase → SQL Editor** to create the `listings` table + instructions to create the public `property-media` storage bucket and paste `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` into **Render → Environment**.
