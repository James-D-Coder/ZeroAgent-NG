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
from pathlib import Path
from typing import Optional

import requests
from PIL import Image

from app.data.seed_listings import ensure_sample_images, get_seed_listings
from app.models import Listing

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
    """Lightweight REST client for Supabase Postgres (`listings` table) and Storage bucket."""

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

    def _init_db(self) -> None:
        if self._supabase is not None:
            try:
                existing = self._supabase.fetch_all()
                if not existing:
                    for seed in get_seed_listings():
                        self._supabase.upsert(seed)
                return
            except Exception as exc:
                logger.warning("Supabase init failed, falling back to local JSON: %s", exc)
                self._supabase = None

        if not self.db_file.exists():
            seeds = [item.model_dump(mode="json") for item in get_seed_listings()]
            self.db_file.write_text(json.dumps(seeds, indent=2), encoding="utf-8")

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
        updated = existing.model_copy(update={"status": status})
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
