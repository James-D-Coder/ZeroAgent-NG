"""Persistent storage (Supabase Postgres + Storage when configured, local JSON fallback)."""

from __future__ import annotations

import hashlib
import io
import json
import logging
import mimetypes
import os
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import requests
from PIL import Image

from app.data.seed_listings import ensure_sample_images, get_seed_listings
from app.models import (
    BlacklistEntry,
    FraudReportRecord,
    FraudReportRequest,
    Listing,
    PolicyViolation,
    SellerRecord,
    TrustFlag,
    VerificationTier,
)
from app.services.auth import (
    DEMO_SELLER_EMAIL,
    DEMO_SELLER_ID,
    DEMO_SELLER_PASSWORD,
    hash_password,
    hash_sensitive_identifier,
    normalize_phone,
)

logger = logging.getLogger("zeroagent.storage")


def compute_photo_hashes(content: bytes) -> list[str]:
    """Return exact SHA-256 hash and an 8x8 perceptual average hash for duplicate detection."""
    sha = f"sha256:{hashlib.sha256(content).hexdigest()[:16]}"
    hashes = [sha]
    try:
        with Image.open(io.BytesIO(content)) as img:
            gray = img.convert("L").resize((8, 8))
            pixels = list(
                gray.get_flattened_data()
                if hasattr(gray, "get_flattened_data")
                else gray.getdata()
            )
            avg = sum(pixels) / max(len(pixels), 1)
            bits = "".join("1" if px >= avg else "0" for px in pixels)
            hashes.append(f"ahash:{int(bits, 2):016x}")
    except Exception:
        pass
    return hashes


class _SupabaseClient:
    """Lightweight REST client for Supabase Postgres (`listings` & `sellers`) and Storage bucket."""

    def __init__(self, url: str, service_key: str, bucket: str) -> None:
        self.url = url.rstrip("/")
        self.key = service_key.strip()
        self.bucket = bucket.strip() or "property-media"
        self._auth_headers: dict[str, str] = {"apikey": self.key}
        if not self.key.startswith("sb_secret_"):
            self._auth_headers["Authorization"] = f"Bearer {self.key}"
        self.headers = {**self._auth_headers, "Content-Type": "application/json"}

    def fetch_all(self) -> list[dict]:
        resp = requests.get(
            f"{self.url}/rest/v1/listings?select=payload&order=created_at.asc",
            headers=self.headers,
            timeout=10,
        )
        resp.raise_for_status()
        return [row["payload"] for row in resp.json() if "payload" in row]

    def upsert(self, listing: Listing) -> None:
        resp = requests.post(
            f"{self.url}/rest/v1/listings",
            headers={**self.headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
            json={
                "id": listing.id,
                "payload": listing.model_dump(mode="json"),
                "created_at": listing.created_at,
            },
            timeout=10,
        )
        resp.raise_for_status()

    def delete(self, listing_id: str) -> None:
        resp = requests.delete(
            f"{self.url}/rest/v1/listings?id=eq.{listing_id}",
            headers=self.headers,
            timeout=10,
        )
        resp.raise_for_status()

    def fetch_all_sellers(self) -> list[dict]:
        resp = requests.get(
            f"{self.url}/rest/v1/sellers?select=payload&order=created_at.asc",
            headers=self.headers,
            timeout=10,
        )
        resp.raise_for_status()
        return [row["payload"] for row in resp.json() if "payload" in row]

    def upsert_seller(self, seller: SellerRecord) -> None:
        resp = requests.post(
            f"{self.url}/rest/v1/sellers",
            headers={**self.headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
            json={
                "id": seller.id,
                "email": seller.email.lower(),
                "payload": seller.model_dump(mode="json"),
                "created_at": seller.created_at,
            },
            timeout=10,
        )
        resp.raise_for_status()

    def fetch_blacklist(self) -> list[dict]:
        resp = requests.get(
            f"{self.url}/rest/v1/blacklist_registry?select=payload&order=created_at.asc",
            headers=self.headers,
            timeout=10,
        )
        resp.raise_for_status()
        return [row["payload"] for row in resp.json() if "payload" in row]

    def upsert_blacklist_entry(self, entry: BlacklistEntry) -> None:
        resp = requests.post(
            f"{self.url}/rest/v1/blacklist_registry",
            headers={**self.headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
            json={
                "id": entry.id,
                "kind": entry.kind,
                "value_hash": entry.value_hash,
                "payload": entry.model_dump(mode="json"),
                "created_at": entry.created_at,
            },
            timeout=10,
        )
        resp.raise_for_status()

    def fetch_fraud_reports(self) -> list[dict]:
        resp = requests.get(
            f"{self.url}/rest/v1/fraud_evidence_logs?select=payload&order=created_at.desc",
            headers=self.headers,
            timeout=10,
        )
        resp.raise_for_status()
        return [row["payload"] for row in resp.json() if "payload" in row]

    def upsert_fraud_report(self, report: FraudReportRecord) -> None:
        resp = requests.post(
            f"{self.url}/rest/v1/fraud_evidence_logs",
            headers={**self.headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
            json={
                "id": report.id,
                "listing_id": report.listing_id,
                "seller_id": report.seller_id,
                "payload": report.model_dump(mode="json"),
                "created_at": report.created_at,
            },
            timeout=10,
        )
        resp.raise_for_status()

    def upload_media(self, content: bytes, object_path: str, content_type: str) -> str:
        resp = requests.post(
            f"{self.url}/storage/v1/object/{self.bucket}/{object_path}",
            headers={
                **self._auth_headers,
                "Content-Type": content_type,
                "x-upsert": "true",
            },
            data=content,
            timeout=25,
        )
        resp.raise_for_status()
        return f"{self.url}/storage/v1/object/public/{self.bucket}/{object_path}"


class ListingStore:
    def __init__(self, data_dir: Path, uploads_dir: Path) -> None:
        self._lock = threading.Lock()
        self.data_dir = data_dir
        self.uploads_dir = uploads_dir
        self.db_file = self.data_dir / "listings.json"
        self.sellers_file = self.data_dir / "sellers.json"
        self.blacklist_file = self.data_dir / "blacklist.json"
        self.fraud_reports_file = self.data_dir / "fraud_reports.json"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        ensure_sample_images(self.uploads_dir)

        sb_url = os.getenv("SUPABASE_URL", "").strip()
        sb_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        sb_bucket = os.getenv("SUPABASE_BUCKET", "property-media").strip()
        self._supabase: Optional[_SupabaseClient] = (
            _SupabaseClient(sb_url, sb_key, sb_bucket) if (sb_url and sb_key) else None
        )
        self._init_db()

    def is_supabase_active(self) -> bool:
        return self._supabase is not None

    def _build_demo_seller(self) -> SellerRecord:
        return SellerRecord(
            id=DEMO_SELLER_ID,
            full_name="Demo Landlord (Calabar & Lagos)",
            email=DEMO_SELLER_EMAIL,
            phone="+234 803 000 0000",
            created_at="2026-12-15T09:00:00+01:00",
            password_hash=hash_password(DEMO_SELLER_PASSWORD),
        )

    def _init_db(self) -> None:
        if self._supabase is not None:
            try:
                existing = self._supabase.fetch_all()
                if not existing:
                    for seed in get_seed_listings():
                        self._supabase.upsert(seed)
                try:
                    existing_sellers = self._supabase.fetch_all_sellers()
                    if not any(s.get("id") == DEMO_SELLER_ID for s in existing_sellers):
                        self._supabase.upsert_seller(self._build_demo_seller())
                except Exception as seller_exc:
                    logger.warning("Supabase sellers init warning (using local sellers fallback): %s", seller_exc)
                return
            except Exception as exc:
                logger.warning("Supabase init failed, falling back to local JSON: %s", exc)
                self._supabase = None

        if not self.db_file.exists():
            seeds = [item.model_dump(mode="json") for item in get_seed_listings()]
            self.db_file.write_text(json.dumps(seeds, indent=2), encoding="utf-8")

        if not self.sellers_file.exists():
            demo = self._build_demo_seller().model_dump(mode="json")
            self.sellers_file.write_text(json.dumps([demo], indent=2), encoding="utf-8")

    def _read_raw(self) -> list[dict]:
        if self._supabase is not None:
            try:
                return self._supabase.fetch_all()
            except Exception as exc:
                logger.warning("Supabase read failed, using local fallback: %s", exc)
        if not self.db_file.exists():
            seeds = [item.model_dump(mode="json") for item in get_seed_listings()]
            self.db_file.write_text(json.dumps(seeds, indent=2), encoding="utf-8")
        return json.loads(self.db_file.read_text(encoding="utf-8"))

    def _read_sellers_raw(self) -> list[dict]:
        if self._supabase is not None:
            try:
                rows = self._supabase.fetch_all_sellers()
                if rows:
                    return rows
            except Exception as exc:
                logger.warning("Supabase sellers read failed, using local fallback: %s", exc)
        if not self.sellers_file.exists():
            demo = self._build_demo_seller().model_dump(mode="json")
            self.sellers_file.write_text(json.dumps([demo], indent=2), encoding="utf-8")
        return json.loads(self.sellers_file.read_text(encoding="utf-8"))

    def get_seller_by_email(self, email: str) -> Optional[SellerRecord]:
        target = email.strip().lower()
        with self._lock:
            rows = self._read_sellers_raw()
        for row in rows:
            if str(row.get("email", "")).strip().lower() == target:
                return SellerRecord.model_validate(row)
        return None

    def get_seller_by_id(self, seller_id: str) -> Optional[SellerRecord]:
        with self._lock:
            rows = self._read_sellers_raw()
        for row in rows:
            if row.get("id") == seller_id:
                return SellerRecord.model_validate(row)
        return None

    def create_seller(self, seller: SellerRecord) -> SellerRecord:
        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.upsert_seller(seller)
                except Exception as exc:
                    logger.warning("Supabase seller upsert failed, saving locally: %s", exc)

            rows = self._read_sellers_raw() if self.sellers_file.exists() else [
                self._build_demo_seller().model_dump(mode="json")
            ]
            rows = [r for r in rows if r.get("id") != seller.id]
            rows.append(seller.model_dump(mode="json"))
            self.sellers_file.write_text(json.dumps(rows, indent=2), encoding="utf-8")
        return seller

    def update_seller(self, seller: SellerRecord) -> SellerRecord:
        return self.create_seller(seller)

    def _read_blacklist_raw(self) -> list[dict]:
        if self._supabase is not None:
            try:
                rows = self._supabase.fetch_blacklist()
                if rows or not self.blacklist_file.exists():
                    return rows
            except Exception as exc:
                logger.warning("Supabase blacklist read failed, using local fallback: %s", exc)
        if not self.blacklist_file.exists():
            return []
        return json.loads(self.blacklist_file.read_text(encoding="utf-8"))

    def list_blacklist(self) -> list[BlacklistEntry]:
        with self._lock:
            rows = self._read_blacklist_raw()
        return [BlacklistEntry.model_validate(r) for r in rows]

    def add_blacklist_entry(self, entry: BlacklistEntry) -> BlacklistEntry:
        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.upsert_blacklist_entry(entry)
                except Exception as exc:
                    logger.warning("Supabase blacklist write failed, saving locally: %s", exc)

            rows = json.loads(self.blacklist_file.read_text(encoding="utf-8")) if self.blacklist_file.exists() else []
            if not any(r.get("kind") == entry.kind and r.get("value_hash") == entry.value_hash for r in rows):
                rows.append(entry.model_dump(mode="json"))
                self.blacklist_file.write_text(json.dumps(rows, indent=2), encoding="utf-8")
        return entry

    def check_blacklist(
        self,
        *,
        email: str = "",
        phone: str = "",
        id_hash: str = "",
        bank_hash: str = "",
        photo_hashes: Optional[list[str]] = None,
    ) -> Optional[BlacklistEntry]:
        probes: list[tuple[str, str]] = []
        if email.strip():
            probes.append(("email", hash_sensitive_identifier("email", email.strip().lower())))
        norm_phone = normalize_phone(phone)
        if norm_phone:
            probes.append(("phone", hash_sensitive_identifier("phone", norm_phone)))
        if id_hash:
            probes.append(("id_number", id_hash))
        if bank_hash:
            probes.append(("bank_account", bank_hash))
        for ph in photo_hashes or []:
            probes.append(("photo_hash", ph))

        if not probes:
            return None

        probe_set = set(probes)
        for entry in self.list_blacklist():
            if (entry.kind, entry.value_hash) in probe_set:
                return entry
        return None

    def _read_fraud_reports_raw(self) -> list[dict]:
        if self._supabase is not None:
            try:
                rows = self._supabase.fetch_fraud_reports()
                if rows or not self.fraud_reports_file.exists():
                    return rows
            except Exception as exc:
                logger.warning("Supabase fraud report read failed, using local fallback: %s", exc)
        if not self.fraud_reports_file.exists():
            return []
        return json.loads(self.fraud_reports_file.read_text(encoding="utf-8"))

    def list_fraud_reports(self) -> list[FraudReportRecord]:
        with self._lock:
            rows = self._read_fraud_reports_raw()
        return [FraudReportRecord.model_validate(r) for r in rows]

    def record_fraud_report(
        self,
        req: FraudReportRequest,
        listing: Listing,
        reporter_fingerprint: str,
    ) -> tuple[FraudReportRecord, bool, bool]:
        """Log buyer fraud report; deduplicate same reporter and auto-quarantine at >=2 independent reports."""
        existing_reports = self.list_fraud_reports()
        for existing in existing_reports:
            if existing.listing_id == req.listing_id and existing.reporter_fingerprint == reporter_fingerprint:
                return existing, False, True

        now = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
        seller_id = listing.owner_id or DEMO_SELLER_ID
        record = FraudReportRecord(
            id=f"fr-{uuid.uuid4().hex[:10]}",
            listing_id=req.listing_id,
            seller_id=seller_id,
            listing_title=listing.title,
            reporter_fingerprint=reporter_fingerprint,
            reason_code=req.reason_code,
            details=req.details.strip(),
            reporter_name=req.reporter_name.strip(),
            reporter_email=req.reporter_email.strip().lower(),
            created_at=now,
        )

        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.upsert_fraud_report(record)
                except Exception as exc:
                    logger.warning("Supabase fraud report upsert failed, saving locally: %s", exc)
            rows = json.loads(self.fraud_reports_file.read_text(encoding="utf-8")) if self.fraud_reports_file.exists() else []
            rows.insert(0, record.model_dump(mode="json"))
            self.fraud_reports_file.write_text(json.dumps(rows, indent=2), encoding="utf-8")

        new_count = (listing.fraud_report_count or 0) + 1
        auto_quarantined = new_count >= 2
        if auto_quarantined:
            new_flags = list(listing.verification.flags)
            new_flags.append(
                TrustFlag(
                    severity="red",
                    category="identity",
                    title="Auto-Quarantined: Multiple Buyer Fraud Reports",
                    detail=f"Removed from public marketplace after {new_count} independent buyer fraud reports ({req.reason_code}).",
                )
            )
            new_violations = list(listing.verification.policy_violations)
            new_violations.append(
                PolicyViolation(
                    code="POL-07_BUYER_FRAUD_REPORTS",
                    title="Multiple Impersonation / Fee-Trap Reports",
                    detail=f"Flagged by {new_count} independent buyers: {req.details.strip()}",
                    action_required="Listing is suspended pending ZeroAgent fraud review.",
                )
            )
            updated_report = listing.verification.model_copy(
                update={
                    "tier": VerificationTier.QUARANTINED,
                    "trust_score": min(listing.verification.trust_score, 25),
                    "flags": new_flags,
                    "policy_violations": new_violations,
                    "next_verification_step": "SUSPENDED BY ANTI-FRAUD GUARD: Multiple buyer fraud reports triggered automatic review.",
                }
            )
            self.replace_listing(
                listing.model_copy(
                    update={
                        "fraud_report_count": new_count,
                        "visibility": "landlord_only",
                        "verification": updated_report,
                    }
                )
            )
            seller = self.get_seller_by_id(seller_id)
            if seller and seller.account_status == "active":
                self.update_seller(seller.model_copy(update={"account_status": "suspended_review"}))
        else:
            self.replace_listing(listing.model_copy(update={"fraud_report_count": new_count}))

        return record, auto_quarantined, False

    def ban_seller_permanently(
        self,
        seller_id: str,
        reason: str,
        listing_id: Optional[str] = None,
    ) -> Optional[SellerRecord]:
        """Tombstone seller account, quarantine all their listings, and write multi-signal blacklist entries."""
        seller = self.get_seller_by_id(seller_id)
        if not seller:
            return None

        now = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
        banned_seller = seller.model_copy(
            update={
                "account_status": "banned_fraud",
                "banned_reason": reason.strip(),
                "banned_at": now,
            }
        )
        self.update_seller(banned_seller)

        entries_to_add: list[tuple[str, str]] = []
        if seller.email:
            entries_to_add.append(("email", hash_sensitive_identifier("email", seller.email.lower())))
        norm_seller_phone = normalize_phone(seller.phone)
        if norm_seller_phone:
            entries_to_add.append(("phone", hash_sensitive_identifier("phone", norm_seller_phone)))
        if seller.bank_account_hash:
            entries_to_add.append(("bank_account", seller.bank_account_hash))
        if seller.id_number_hash:
            entries_to_add.append(("id_number", seller.id_number_hash))

        owner_listings = self.list_by_owner(seller_id)
        for item in owner_listings:
            norm_item_phone = normalize_phone(item.landlord_phone)
            if norm_item_phone:
                entries_to_add.append(("phone", hash_sensitive_identifier("phone", norm_item_phone)))
            if item.bank_account_hash:
                entries_to_add.append(("bank_account", item.bank_account_hash))
            if item.id_number_hash:
                entries_to_add.append(("id_number", item.id_number_hash))
            for ph in item.photo_hashes:
                entries_to_add.append(("photo_hash", ph))

            if listing_id is None or item.id == listing_id or item.visibility == "public":
                ban_violation = PolicyViolation(
                    code="POL-08_PERMANENT_FRAUD_BAN",
                    title="Seller Permanently Blacklisted for Fraud",
                    detail=reason.strip(),
                    action_required="This account is permanently banned from listing properties on ZeroAgent NG.",
                )
                v_list = list(item.verification.policy_violations)
                if not any(v.code == "POL-08_PERMANENT_FRAUD_BAN" for v in v_list):
                    v_list.append(ban_violation)
                rep = item.verification.model_copy(
                    update={
                        "tier": VerificationTier.QUARANTINED,
                        "trust_score": 5,
                        "policy_violations": v_list,
                        "next_verification_step": "PERMANENTLY BLOCKED: Seller banned under ZeroAgent Anti-Impersonation Policy.",
                    }
                )
                self.replace_listing(item.model_copy(update={"visibility": "landlord_only", "verification": rep}))

        seen: set[tuple[str, str]] = set()
        for kind, val_hash in entries_to_add:
            if not val_hash or (kind, val_hash) in seen:
                continue
            seen.add((kind, val_hash))
            self.add_blacklist_entry(
                BlacklistEntry(
                    id=f"bl-{uuid.uuid4().hex[:10]}",
                    kind=kind,  # type: ignore[arg-type]
                    value_hash=val_hash,
                    seller_id=seller_id,
                    reason=reason.strip(),
                    created_at=now,
                )
            )

        return banned_seller

    def clear_seller_suspension(self, seller_id: str) -> Optional[SellerRecord]:
        seller = self.get_seller_by_id(seller_id)
        if not seller or seller.account_status == "banned_fraud":
            return seller
        restored = seller.model_copy(update={"account_status": "active"})
        return self.update_seller(restored)

    def list_all(
        self,
        include_quarantined: bool = False,
        include_unavailable: bool = False,
        include_landlord_only: bool = False,
    ) -> list[Listing]:
        with self._lock:
            raw = self._read_raw()
        listings = [Listing.model_validate(item) for item in raw]
        if not include_quarantined:
            listings = [
                item
                for item in listings
                if item.verification.tier.value != "High Scam Risk — Quarantined"
            ]
        if not include_unavailable:
            listings = [item for item in listings if item.status == "available"]
        if not include_landlord_only:
            listings = [item for item in listings if item.visibility == "public"]
        return list(reversed(listings))

    def list_by_owner(self, owner_id: str) -> list[Listing]:
        all_items = self.list_all_including_quarantined()
        return [
            item
            for item in all_items
            if (item.owner_id or DEMO_SELLER_ID) == owner_id
        ]

    def list_all_including_quarantined(self) -> list[Listing]:
        return self.list_all(
            include_quarantined=True,
            include_unavailable=True,
            include_landlord_only=True,
        )

    def get_by_id(self, listing_id: str) -> Optional[Listing]:
        for item in self.list_all_including_quarantined():
            if item.id == listing_id:
                return item
        return None

    def find_duplicate_photo(
        self, hashes: list[str], exclude_listing_id: Optional[str] = None
    ) -> Optional[str]:
        if not hashes:
            return None
        target = set(hashes)
        for entry in self.list_blacklist():
            if entry.kind == "photo_hash" and entry.value_hash in target:
                return f"BLACKLISTED FRAUD LISTING ({entry.reason})"
        for item in self.list_all_including_quarantined():
            if exclude_listing_id and item.id == exclude_listing_id:
                continue
            if target & set(item.photo_hashes):
                return item.title
        return None

    def add_listing(self, listing: Listing) -> Listing:
        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.upsert(listing)
                    return listing
                except Exception as exc:
                    logger.warning("Supabase insert failed, saving locally: %s", exc)

            raw = json.loads(self.db_file.read_text(encoding="utf-8")) if self.db_file.exists() else []
            raw.append(listing.model_dump(mode="json"))
            self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
        return listing

    def replace_listing(self, updated: Listing) -> Optional[Listing]:
        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.upsert(updated)
                    return updated
                except Exception as exc:
                    logger.warning("Supabase update failed, falling back locally: %s", exc)

            if not self.db_file.exists():
                return None
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            for idx, item in enumerate(raw):
                if item.get("id") == updated.id:
                    raw[idx] = updated.model_dump(mode="json")
                    self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
                    return updated
        return None

    def update_status(self, listing_id: str, status: str) -> Optional[Listing]:
        existing = self.get_by_id(listing_id)
        if not existing:
            return None
        closed_at = (
            datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
            if status == "rented_or_sold"
            else None
        )
        updated = existing.model_copy(update={"status": status, "closed_at": closed_at})
        return self.replace_listing(updated)

    def delete_listing(self, listing_id: str) -> bool:
        with self._lock:
            if self._supabase is not None:
                try:
                    self._supabase.delete(listing_id)
                    return True
                except Exception as exc:
                    logger.warning("Supabase delete failed: %s", exc)

            if not self.db_file.exists():
                return False
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            new_raw = [item for item in raw if item.get("id") != listing_id]
            if len(new_raw) == len(raw):
                return False
            self.db_file.write_text(json.dumps(new_raw, indent=2), encoding="utf-8")
        return True

    def save_upload(self, content: bytes, original_filename: str, folder: str = "photos") -> str:
        ext = Path(original_filename or "upload.jpg").suffix.lower()
        allowed_exts = {".jpg", ".jpeg", ".png", ".webp", ".svg", ".mp4", ".webm", ".mov"}
        if ext not in allowed_exts:
            ext = ".mp4" if folder == "videos" else ".jpg"
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"

        if self._supabase is not None:
            try:
                mime = mimetypes.guess_type(safe_name)[0] or (
                    "video/mp4" if folder == "videos" else "image/jpeg"
                )
                return self._supabase.upload_media(content, f"{folder}/{safe_name}", mime)
            except Exception as exc:
                logger.warning("Supabase media upload failed, saving locally: %s", exc)

        dest_dir = self.uploads_dir / folder if folder != "photos" else self.uploads_dir
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / safe_name
        dest.write_bytes(content)
        return f"/uploads/{folder}/{safe_name}" if folder != "photos" else f"/uploads/{safe_name}"
