"""Thread-safe local JSON storage and image upload persistence for VeriShelter NG."""

from __future__ import annotations

import json
import threading
import uuid
from pathlib import Path
from typing import Optional

from app.data.seed_listings import ensure_sample_images, get_seed_listings
from app.models import Listing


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
        self, include_quarantined: bool = False, include_unavailable: bool = False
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
        return list(reversed(listings))

    def list_all_including_quarantined(self) -> list[Listing]:
        return self.list_all(include_quarantined=True, include_unavailable=True)

    def get_by_id(self, listing_id: str) -> Optional[Listing]:
        for item in self.list_all(include_quarantined=True, include_unavailable=True):
            if item.id == listing_id:
                return item
        return None

    def add_listing(self, listing: Listing) -> Listing:
        with self._lock:
            raw = json.loads(self.db_file.read_text(encoding="utf-8"))
            raw.append(listing.model_dump(mode="json"))
            self.db_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
        return listing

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
