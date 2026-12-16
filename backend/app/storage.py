"""Thread-safe local JSON storage, image hashing, and upload persistence for ZeroAgent NG."""

from __future__ import annotations

import hashlib
import io
import json
import threading
import uuid
from pathlib import Path
from typing import Optional

from PIL import Image

from app.data.seed_listings import ensure_sample_images, get_seed_listings
from app.models import Listing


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


class ListingStore:
    def __init__(self, data_dir: Path, uploads_dir: Path) -> None:
        self._lock = threading.Lock()
        self.data_dir = data_dir
        self.uploads_dir = uploads_dir
        self.db_file = self.data_dir / "listings.json"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        ensure_sample_images(self.uploads_dir)
        self._init_db()

    def _init_db(self) -> None:
        if not self.db_file.exists():
            seeds = [item.model_dump(mode="json") for item in get_seed_listings()]
            self.db_file.write_text(json.dumps(seeds, indent=2), encoding="utf-8")

    def list_all(
        self,
        include_quarantined: bool = False,
        include_unavailable: bool = False,
        include_landlord_only: bool = False,
    ) -> list[Listing]:
        with self._lock:
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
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
        """Return matching listing title if any uploaded photo hash matches another listing."""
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
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            raw.append(listing.model_dump(mode="json"))
            self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
        return listing

    def replace_listing(self, updated: Listing) -> Optional[Listing]:
        with self._lock:
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            for idx, item in enumerate(raw):
                if item.get("id") == updated.id:
                    raw[idx] = updated.model_dump(mode="json")
                    self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
                    return updated
        return None

    def update_status(self, listing_id: str, status: str) -> Optional[Listing]:
        with self._lock:
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            updated_item: Optional[Listing] = None
            for idx, item in enumerate(raw):
                if item.get("id") == listing_id:
                    item["status"] = status
                    updated_item = Listing.model_validate(item)
                    raw[idx] = updated_item.model_dump(mode="json")
                    break
            if updated_item is not None:
                self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
        return updated_item

    def delete_listing(self, listing_id: str) -> bool:
        with self._lock:
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            new_raw = [item for item in raw if item.get("id") != listing_id]
            if len(new_raw) == len(raw):
                return False
            self.db_file.write_text(json.dumps(new_raw, indent=2), encoding="utf-8")
        return True

    def save_upload(self, content: bytes, original_filename: str) -> str:
        ext = Path(original_filename or "upload.jpg").suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp", ".svg"}:
            ext = ".jpg"
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        dest = self.uploads_dir / safe_name
        dest.write_bytes(content)
        return f"/uploads/{safe_name}"
