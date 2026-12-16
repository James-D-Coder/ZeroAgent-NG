# Implementation Plan — Seller Accounts, Ownership Isolation & Personal Dashboard

**Status:** Proposal awaiting user approval (no app code edited yet).  
**Target Workspace:** `c:\Users\HOME\hackathon`

---

## 1. Architecture Choice: FastAPI Auth (Option A) vs. Supabase Client Auth (Option B)

* **Option A (Recommended): FastAPI Signed-Token Auth (`sellers` table in Supabase + local JSON fallback)**
  * **Zero extra dependencies:** Uses Python stdlib (`hashlib.pbkdf2_hmac` for password hashing + `hmac` signed Bearer tokens).
  * **Zero demo friction:** Sellers sign up in 5 seconds (Name, Phone, Email, Password) and access their private dashboard immediately—no confirmation-email delays during live judging.
  * **Strict backend enforcement:** `owner_id` ownership is enforced on the FastAPI API (`HTTP 403` if Seller A tries to view, edit, re-verify, or delete Seller B's property).
  * **Works everywhere:** Persists in Supabase Postgres when configured, and falls back to `backend/data/sellers.json` for local dev and automated tests.
* **Option B (Alternative): Supabase Auth (`@supabase/supabase-js`)**
  * Requires configuring `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` on Vercel, disabling email confirmation in Supabase, and verifying JWTs on Render.

---

## 2. How Each Seller Gets a Unique, Isolated Experience

### A. Buyer Side Stays Frictionless (`/`)
* Buyers and tenants **do not** need an account to search, inspect Trust Audits, watch walkthroughs, or download Direct Memoranda.
* They only ever see `public` + `available` listings across all verified sellers.

### B. Dedicated Authenticated Seller Portal (`/landlord`)
1. **Sign Up / Log In Gate:**
   * Clean **Sign In** and **Create Seller Account** forms (Full Name, Direct Phone/WhatsApp, Email, Password).
   * Optional **1-Click "Demo Seller Login"** button (`demo.seller@zeroagent.ng`) so competition judges can instantly inspect seeded Cross River/Lagos listings owned by the demo seller without typing.
2. **Strict Ownership Isolation (`owner_id`):**
   * Every new upload attaches `owner_id = current_seller.id` and automatically pre-fills `landlord_name` and `landlord_phone` from the seller's verified profile.
   * `GET /api/landlord/listings` requires a valid Bearer token and returns **only** that seller's own properties (`public`, `landlord_only` policy holds, and `rented_or_sold` closed deals).
   * `PATCH /api/listings/{id}/status`, `POST /api/listings/{id}/reverify`, and `DELETE /api/listings/{id}` verify `listing.owner_id == current_seller.id` (`403 Forbidden` otherwise).
3. **Unique Per-Seller Sales & Portfolio Tracking:**
   * Personalized greeting (`Welcome, <Seller Name>`) + Seller Standing badge (tracks policy strikes across that seller's uploads).
   * **4 Personal Seller KPIs:** `Live Public Deals`, `Policy Holds (Needs Fix)`, `Closed / Rented-Sold Deals`, and `Estimated Direct Value`.
   * **Filter Tabs Inside `Manage Properties`:** `All Mine` | `Live` | `Policy Holds` | `Closed (Rented / Sold)` — recording `closed_at` timestamp when a seller marks a unit rented or sold so they can track completed deals.

---

## 3. Planned File Changes (Upon Approval)

1. **`supabase_schema.sql`:** Add `public.sellers` table SQL (`id TEXT PRIMARY KEY, email TEXT UNIQUE, payload JSONB, created_at TIMESTAMPTZ`).
2. **`backend/app/models.py`:** Add `SellerRegisterRequest`, `SellerLoginRequest`, `SellerProfile`, `AuthResponse`; add `owner_id: Optional[str] = None` and `closed_at: Optional[str] = None` to `Listing`.
3. **`backend/app/services/auth.py` (new):** Password hashing (`pbkdf2_hmac`), signed HMAC Bearer token creation/verification, and FastAPI `get_current_seller` dependency.
4. **`backend/app/storage.py`:** Add seller persistence (`sellers` table in Supabase + `sellers.json` fallback) and `list_by_owner(owner_id)` query.
5. **`backend/app/data/seed_listings.py`:** Assign seeded demo listings to `demo-seller-001` (`demo.seller@zeroagent.ng`) so the demo account immediately has realistic active, closed, and quarantined examples.
6. **`backend/app/main.py`:** Add `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/landlord/listings`, and enforce `owner_id` checks on `verify-and-publish`, `reverify`, `status`, and `delete`.
7. **`frontend/src/lib/types.ts` & `api.ts`:** Add auth helpers + Bearer token storage (`zeroagent_seller_token_v1`) + `401` auto-sign-out handling.
8. **`frontend/src/app/landlord/page.tsx`:** Add Sign Up / Sign In gate (with optional 1-click Demo Seller shortcut), Sign Out button, personalized Seller Portfolio KPIs, `Live | Policy Holds | Closed Deals` sub-tabs, and pre-filled seller name/phone on upload.
9. **`backend/tests/test_engine.py` & `process.md`:** Add tests proving Seller A cannot view, modify, or delete Seller B's listings (`403`), and log Entry 21.
