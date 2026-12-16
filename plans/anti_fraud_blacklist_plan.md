# Anti-Impersonation & Permanent Blacklist Implementation Plan

## Objective
Stop scammers from uploading someone else's property, impersonating landlords, collecting inspection fees or deposits offline, and returning with new email accounts. Every ban must preserve immutable evidence and block future re-entry across email, normalized phone, hashed ID/bank details, and stolen photo hashes.

> **Security Posture Alignment:** Keeps Landlord/Seller authentication strict and intentional (`/landlord` email + password + anti-fraud KYC), while leaving any future **Google One Tap** integration strictly for Buyers/Visitors (used for low-friction browsing, saved deals, and authenticated buyer fraud reports).

---

## Architecture Overview

```mermaid
flowchart TD
    S["Seller Upload (/landlord)"] --> G1["Gate 1: Blacklist Check (Email, +234 Phone, ID Hash, Bank Hash, Photo Hashes)"]
    G1 -- "Hit" --> BAN["Auto-Ban Account & Quarantine Listing"]
    G1 -- "Clear" --> G2["Gate 2: Key-in-Lock Video Code (ZA-XXXX) + Bank Account Name Match"]
    G2 --> PUB["Live Listing Shows Verified Owner + Bank Name Warning"]
    PUB --> RPT["Buyer Clicks 'Report Fraud / Fee Trap'"]
    RPT --> THRESH{"2+ Valid Reports or Admin Ban?"}
    THRESH -- "Yes" --> TOMB["Tombstone Seller (banned_fraud) + Write blacklist_registry + Revoke Token"]
```

---

## Detailed Changes

### 1. Database & Storage Layer
- **[supabase_schema.sql](file:///c:/Users/HOME/hackathon/supabase_schema.sql)** & **[.env.example](file:///c:/Users/HOME/hackathon/backend/.env.example):**
  - Add `public.blacklist_registry` (`id`, `kind`, `value_hash`, `payload`, `created_at`) and `public.fraud_evidence_logs` (`id`, `listing_id`, `seller_id`, `payload`, `created_at`) with Row Level Security enabled.
  - Document `ADMIN_SECRET=` in `backend/.env.example` for moderation endpoints.
- **[models.py](file:///c:/Users/HOME/hackathon/backend/app/models.py):**
  - Extend `SellerRecord` & `SellerProfile` with `account_status: Literal["active", "suspended_review", "banned_fraud"] = "active"`, `banned_reason: Optional[str] = None`, and `banned_at: Optional[str] = None`.
  - Extend `Listing` with `challenge_code: Optional[str] = None`, `bank_name: Optional[str] = None`, `bank_account_holder: Optional[str] = None`, `bank_account_last4: Optional[str] = None`, `bank_account_hash: Optional[str] = None`, and `fraud_report_count: int = 0`.
  - Add `FraudReportRequest`, `FraudReportRecord`, `BlacklistEntry`, and `AdminBanRequest`.
- **[storage.py](file:///c:/Users/HOME/hackathon/backend/app/storage.py):**
  - Extend `_SupabaseClient` + local JSON fallback (`blacklist.json`, `fraud_reports.json`).
  - Implement:
    - `normalize_phone(phone)` and `hash_identifier(prefix, raw_value)` (salted/normalized SHA-256 — raw NIN or full bank account numbers are never stored in plaintext).
    - `check_blacklist(email, phone, id_hashes, bank_hash, photo_hashes) -> Optional[BlacklistEntry]`
    - `ban_seller_permanently(seller_id, reason, listing_ids)` -> tombstones `sellers.account_status = "banned_fraud"` (never deletes the row), hides all owner listings (`visibility = "landlord_only"`, tier = `QUARANTINED`), and writes all known identifiers + `photo_hashes` into `blacklist_registry`.
    - `record_fraud_report(report)` -> deduplicates per buyer/device, increments `fraud_report_count`, and auto-quarantines + sets `suspended_review` at `>= 2` independent reports.

### 2. Backend API Gates (`backend/app/main.py`)
- **`get_current_seller`:** Reject banned sellers immediately (`HTTP 403`) on every request, killing active Bearer tokens the instant a seller is banned.
- **`POST /api/auth/register`:** Check `email` and normalized `phone` against `blacklist_registry` before creating an account; block with `HTTP 403`.
- **`GET /api/landlord/challenge-code`:** Issues a fresh `ZA-XXXX` single-use verification code shown during Step 3 video upload so scammers cannot reuse old downloaded walkthrough clips.
- **`POST /api/listings/verify-and-publish` & `reverify`:**
  - Accept optional `challenge_code`, `bank_name`, `bank_account_number`, `bank_account_holder`, and `owner_id_number`.
  - Check `phone`, `bank_account_hash`, `id_number_hash`, and `photo_hashes` (from `compute_photo_hashes`) against `blacklist_registry`. If matched, quarantine the listing and ban the account immediately.
  - Cross-check `bank_account_holder` against `landlord_name` / extracted document owner name to flag mismatches before going live.
- **`POST /api/fraud/report`:** Buyer-accessible endpoint logging fraud/impersonation incidents into `fraud_evidence_logs` and triggering auto-quarantine at threshold.
- **`GET /api/admin/fraud-queue` & `POST /api/admin/ban-seller/{seller_id}`:** Protected by `X-Admin-Key` (`ADMIN_SECRET`) for inspecting fraud evidence and issuing one-click permanent bans.

### 3. Frontend UI Updates
- **[types.ts](file:///c:/Users/HOME/hackathon/frontend/src/lib/types.ts)** & **[api.ts](file:///c:/Users/HOME/hackathon/frontend/src/lib/api.ts):**
  - Add fraud report, challenge code, bank-verification fields, and admin moderation helpers.
- **[landlord/page.tsx](file:///c:/Users/HOME/hackathon/frontend/src/app/landlord/page.tsx):**
  - Display a generated **Video Challenge Code (`ZA-XXXX`)** prompt in Step 3 (*"Show this handwritten code + lock/door entry + PHED/IKEDC meter in your ≥10s walkthrough"*).
  - Add **Verified Receiving Bank Name & Account Holder** fields (account number hashed server-side; only last 4 digits + holder name stored/displayed).
  - Show clear restriction banner if an account is `suspended_review` or `banned_fraud`.
- **[ListingDetailModal.tsx](file:///c:/Users/HOME/hackathon/frontend/src/components/ListingDetailModal.tsx):**
  - Show the **Verified Recipient Bank Name** + warning banner (*"Never pay inspection fees or transfer to any account whose name differs from the verified landlord above"*).
  - Add a **"Report Fraud / Impersonation"** button + structured form (inspection fee trap, wrong house shown, mismatched bank name, stolen photos).
- **`frontend/src/app/admin/page.tsx`** *(new lightweight moderation console)*:
  - Key-gated (`X-Admin-Key`) Fraud Moderation page listing flagged listings, buyer incident counts, and evidence summaries with **"Permanently Blacklist Seller & Photos"** and **"Clear Flag"** actions.

---

## Verification Plan
- **Backend (`unittest`):** Add tests in [test_engine.py](file:///c:/Users/HOME/hackathon/backend/tests/test_engine.py) verifying:
  1. Single report logs evidence cleanly; 2 independent buyer reports auto-quarantine the listing.
  2. Permanent ban (`ban-seller`) tombstones the seller, revokes active Bearer token (`403`), blocks re-registration with the same email or `+234` phone (`403`), and catches a second account attempting to re-upload blacklisted `photo_hashes` or `bank_account_hash`.
  3. Bank holder mismatch flags an identity warning on verification.
- **Frontend:** Run `tsc --noEmit`, `npm run lint`, and `npm run build` (`frontend/`).
- **Process Log:** Append chronological entry to `process.md`.
