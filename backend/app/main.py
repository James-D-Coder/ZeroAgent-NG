"""VeriShelter NG FastAPI Backend — Zero-Agent AI Housing & Land Verification API."""

from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.data.nigeria_benchmarks import AREA_BENCHMARKS
from app.models import (
    AgreementRequest,
    AgreementResponse,
    DealType,
    DraftAnalysisRequest,
    DraftAnalysisResponse,
    Listing,
    ListingStatusUpdate,
    SearchRequest,
    SearchResponse,
)
from app.services.ai_engine import VeriShelterAI
from app.storage import ListingStore, compute_photo_hashes

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = BASE_DIR / "uploads"

app = FastAPI(
    title="ZeroAgent NG API",
    description="Zero-Agent AI Housing & Land Trust Engine for Cross River, Lagos & Nigeria",
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = ListingStore(data_dir=DATA_DIR, uploads_dir=UPLOADS_DIR)
ai_engine = VeriShelterAI()

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "service": "ZeroAgent NG API",
        "gemini_configured": ai_engine.is_gemini_configured(),
        "ai_mode": "gemini" if ai_engine.is_gemini_configured() else "smart-fallback",
        "storage_mode": "supabase" if store.is_supabase_active() else "local-json",
        "model": ai_engine.model,
        "total_listings": len(store.list_all(include_quarantined=True)),
    }


@app.get("/api/benchmarks")
def get_benchmarks() -> dict:
    all_listings = store.list_all(
        include_quarantined=True,
        include_unavailable=True,
        include_landlord_only=True,
    )
    public_available = store.list_all(
        include_quarantined=False,
        include_unavailable=False,
        include_landlord_only=False,
    )
    quarantined = [
        item for item in all_listings if item.verification.tier.value == "High Scam Risk — Quarantined"
    ]
    total_agent_saved = sum(
        item.verification.pricing_audit.estimated_agent_fee_saved_ngn for item in public_available
    )
    return {
        "areas": AREA_BENCHMARKS,
        "impact": {
            "verified_or_prescreened_count": len(public_available),
            "scams_quarantined_count": len(quarantined),
            "total_agent_fees_saved_ngn": total_agent_saved,
            "states_covered": sorted({a["state"] for a in AREA_BENCHMARKS}),
            "available_states": sorted({item.state for item in public_available}),
        },
    }


@app.get("/api/listings", response_model=list[Listing])
def list_listings(
    include_quarantined: bool = False,
    include_unavailable: bool = False,
    include_landlord_only: bool = False,
    state: Optional[str] = None,
    deal_type: Optional[DealType] = None,
    max_price_ngn: Optional[int] = None,
) -> list[Listing]:
    items = store.list_all(
        include_quarantined=include_quarantined,
        include_unavailable=include_unavailable,
        include_landlord_only=include_landlord_only,
    )
    if state and state.lower() != "all":
        items = [x for x in items if state.lower() in x.state.lower()]
    if deal_type:
        items = [x for x in items if x.deal_type == deal_type]
    if max_price_ngn is not None:
        items = [x for x in items if x.price_ngn <= max_price_ngn]
    return items


@app.get("/api/listings/{listing_id}", response_model=Listing)
def get_listing(listing_id: str) -> Listing:
    item = store.get_by_id(listing_id)
    if not item:
        raise HTTPException(status_code=404, detail="Listing not found")
    return item


@app.patch("/api/listings/{listing_id}/status", response_model=Listing)
def update_listing_status(listing_id: str, payload: ListingStatusUpdate) -> Listing:
    updated = store.update_status(listing_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Listing not found")
    return updated


@app.delete("/api/listings/{listing_id}")
def delete_listing(listing_id: str) -> dict:
    removed = store.delete_listing(listing_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Listing not found")
    return {"deleted": True, "id": listing_id}


@app.post("/api/listings/analyze-draft", response_model=DraftAnalysisResponse)
def analyze_draft(req: DraftAnalysisRequest) -> DraftAnalysisResponse:
    return ai_engine.analyze_draft(req)


@app.post("/api/listings/search", response_model=SearchResponse)
def search_listings(req: SearchRequest) -> SearchResponse:
    pool = store.list_all(include_quarantined=req.include_quarantined)
    ai_mode, intent, filters, results = ai_engine.smart_search(
        query=req.query,
        listings=pool,
        state_filter=req.state,
        deal_type_filter=req.deal_type,
        max_price_ngn=req.max_price_ngn,
    )
    return SearchResponse(
        ai_mode=ai_mode,  # type: ignore[arg-type]
        interpreted_intent=intent,
        applied_filters=filters,
        results=results,
    )


@app.post("/api/listings/verify-and-publish", response_model=Listing)
async def verify_and_publish_listing(
    title: str = Form(...),
    description: str = Form(...),
    pidgin_summary: str = Form(""),
    state: str = Form(...),
    lga: str = Form(...),
    neighborhood: str = Form(...),
    deal_type: DealType = Form(...),
    property_type: str = Form("Self-Contained"),
    bedrooms: int = Form(1),
    land_size_sqm: Optional[int] = Form(None),
    price_ngn: int = Form(...),
    landlord_name: str = Form(...),
    landlord_phone: str = Form(...),
    is_distress_or_scrap: bool = Form(False),
    amenities_json: str = Form("[]"),
    submitted_doc_types_json: str = Form("[]"),
    document_text_or_notes: str = Form(""),
    property_photos: list[UploadFile] = File(default=[]),
    document_photos: list[UploadFile] = File(default=[]),
    walkthrough_video: Optional[UploadFile] = File(default=None),
) -> Listing:
    try:
        amenities = [str(x) for x in json.loads(amenities_json)]
    except Exception:
        amenities = []

    try:
        doc_types = [str(x) for x in json.loads(submitted_doc_types_json)]
    except Exception:
        doc_types = []

    prop_img_tuples: list[tuple[bytes, str]] = []
    saved_urls: list[str] = []
    photo_hashes: list[str] = []

    for photo in property_photos:
        content = await photo.read()
        if content:
            prop_img_tuples.append((content, photo.content_type or "image/jpeg"))
            photo_hashes.extend(compute_photo_hashes(content))
            saved_urls.append(store.save_upload(content, photo.filename or "property.jpg"))

    doc_img_tuples: list[tuple[bytes, str]] = []
    for doc_file in document_photos:
        content = await doc_file.read()
        if content:
            doc_img_tuples.append((content, doc_file.content_type or "image/jpeg"))

    video_url: Optional[str] = None
    if walkthrough_video and walkthrough_video.filename:
        vid_bytes = await walkthrough_video.read()
        if vid_bytes:
            if len(vid_bytes) > 25 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Walkthrough video must be 25 MB or smaller.")
            video_url = store.save_upload(vid_bytes, walkthrough_video.filename, folder="videos")

    if not saved_urls:
        if deal_type == DealType.BUY_LAND:
            saved_urls = ["/images/listings/akpabuyo-land.jpg"]
        elif deal_type == DealType.BUY_HOUSE:
            saved_urls = ["/images/listings/calabar-bungalow.jpg"]
        elif is_distress_or_scrap:
            saved_urls = ["/images/listings/calabar-fixer.jpg"]
        else:
            saved_urls = ["/images/listings/ikorodu-flat.jpg"]

    dup_title = store.find_duplicate_photo(photo_hashes)
    report, visibility = ai_engine.verify_listing(
        title=title,
        description=description,
        state=state,
        lga=lga,
        neighborhood=neighborhood,
        deal_type=deal_type,
        property_type=property_type,
        bedrooms=bedrooms,
        price_ngn=price_ngn,
        landlord_name=landlord_name,
        submitted_doc_types=doc_types,
        document_text_or_notes=document_text_or_notes,
        is_distress_or_scrap=is_distress_or_scrap,
        property_images=prop_img_tuples,
        doc_images=doc_img_tuples,
        duplicate_photo_title=dup_title,
        has_walkthrough_video=bool(video_url),
    )

    if report.tier.value == "High Scam Risk — Quarantined" and not property_photos:
        saved_urls = ["/uploads/samples/ajah-scam-demo.svg"]

    price_unit = "outright" if deal_type in {DealType.BUY_HOUSE, DealType.BUY_LAND} else "per_year"
    listing_id = f"vs-{state[:3].lower().replace(' ', '')}-{uuid.uuid4().hex[:6]}"

    listing = Listing(
        id=listing_id,
        title=title.strip(),
        description=description.strip(),
        pidgin_summary=pidgin_summary.strip() or f"Direct listing in {neighborhood}, {lga} ({state}) with zero agent fee.",
        state=state.strip(),
        lga=lga.strip(),
        neighborhood=neighborhood.strip(),
        deal_type=deal_type,
        property_type=property_type.strip(),
        bedrooms=bedrooms,
        land_size_sqm=land_size_sqm,
        price_ngn=price_ngn,
        price_unit=price_unit,
        landlord_name=landlord_name.strip(),
        landlord_phone=landlord_phone.strip(),
        is_distress_or_scrap=is_distress_or_scrap,
        amenities=amenities or ["Zero Agent Fee", "Direct Landlord"],
        image_urls=saved_urls,
        video_url=video_url,
        photo_hashes=photo_hashes,
        visibility=visibility,  # type: ignore[arg-type]
        created_at=datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        verification=report,
    )
    return store.add_listing(listing)


@app.post("/api/listings/{listing_id}/reverify", response_model=Listing)
async def reverify_listing(
    listing_id: str,
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    price_ngn: Optional[int] = Form(None),
    submitted_doc_types_json: Optional[str] = Form(None),
    document_text_or_notes: str = Form(""),
    property_photos: list[UploadFile] = File(default=[]),
    document_photos: list[UploadFile] = File(default=[]),
    walkthrough_video: Optional[UploadFile] = File(default=None),
) -> Listing:
    existing = store.get_by_id(listing_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Listing not found")

    new_title = (title or existing.title).strip()
    new_desc = (description or existing.description).strip()
    new_price = price_ngn if price_ngn is not None else existing.price_ngn
    if submitted_doc_types_json:
        try:
            doc_types = [str(x) for x in json.loads(submitted_doc_types_json)]
        except Exception:
            doc_types = existing.verification.document_audit.submitted_doc_types
    else:
        doc_types = existing.verification.document_audit.submitted_doc_types

    prop_img_tuples: list[tuple[bytes, str]] = []
    saved_urls = list(existing.image_urls)
    photo_hashes = list(existing.photo_hashes)

    uploaded_props = [p for p in property_photos if p.filename]
    if uploaded_props:
        new_urls: list[str] = []
        new_hashes: list[str] = []
        for photo in uploaded_props:
            content = await photo.read()
            if content:
                prop_img_tuples.append((content, photo.content_type or "image/jpeg"))
                new_hashes.extend(compute_photo_hashes(content))
                new_urls.append(store.save_upload(content, photo.filename or "property.jpg"))
        if new_urls:
            saved_urls = new_urls
            photo_hashes = new_hashes

    doc_img_tuples: list[tuple[bytes, str]] = []
    for doc_file in document_photos:
        content = await doc_file.read()
        if content:
            doc_img_tuples.append((content, doc_file.content_type or "image/jpeg"))

    video_url = existing.video_url
    if walkthrough_video and walkthrough_video.filename:
        vid_bytes = await walkthrough_video.read()
        if vid_bytes:
            if len(vid_bytes) > 25 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Walkthrough video must be 25 MB or smaller.")
            video_url = store.save_upload(vid_bytes, walkthrough_video.filename, folder="videos")

    dup_title = store.find_duplicate_photo(photo_hashes, exclude_listing_id=existing.id)
    report, visibility = ai_engine.verify_listing(
        title=new_title,
        description=new_desc,
        state=existing.state,
        lga=existing.lga,
        neighborhood=existing.neighborhood,
        deal_type=existing.deal_type,
        property_type=existing.property_type,
        bedrooms=existing.bedrooms,
        price_ngn=new_price,
        landlord_name=existing.landlord_name,
        submitted_doc_types=doc_types,
        document_text_or_notes=document_text_or_notes,
        is_distress_or_scrap=existing.is_distress_or_scrap,
        property_images=prop_img_tuples,
        doc_images=doc_img_tuples,
        duplicate_photo_title=dup_title,
        has_walkthrough_video=bool(video_url),
    )

    updated = existing.model_copy(
        update={
            "title": new_title,
            "description": new_desc,
            "price_ngn": new_price,
            "image_urls": saved_urls,
            "video_url": video_url,
            "photo_hashes": photo_hashes,
            "visibility": visibility,
            "verification": report,
        }
    )
    saved = store.replace_listing(updated)
    return saved or updated


@app.post("/api/agreements/generate", response_model=AgreementResponse)
def generate_agreement(req: AgreementRequest) -> AgreementResponse:
    listing = store.get_by_id(req.listing_id)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    return ai_engine.generate_agreement(listing, req)
