"""VeriShelter NG FastAPI Backend — Zero-Agent AI Housing & Land Verification API."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles

from app.data.nigeria_benchmarks import AREA_BENCHMARKS
from app.models import (
    AdminBanRequest,
    AgreementRequest,
    AgreementResponse,
    AuthResponse,
    BuyerAuthResponse,
    BuyerProfile,
    DealType,
    DraftAnalysisRequest,
    DraftAnalysisResponse,
    FraudReportRequest,
    GoogleAuthRequest,
    Listing,
    ListingStatusUpdate,
    SearchRequest,
    SearchResponse,
    SellerLoginRequest,
    SellerProfile,
    SellerRecord,
    SellerRegisterRequest,
)
from app.services.ai_engine import VeriShelterAI
from app.services.auth import (
    DEMO_SELLER_ID,
    create_access_token,
    create_buyer_token,
    decode_access_token,
    generate_challenge_code,
    hash_password,
    hash_sensitive_identifier,
    normalize_phone,
    verify_google_id_token,
    verify_password,
)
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


def _to_seller_profile(seller: SellerRecord) -> SellerProfile:
    return SellerProfile(
        id=seller.id,
        full_name=seller.full_name,
        email=seller.email,
        phone=seller.phone,
        created_at=seller.created_at,
        account_status=seller.account_status,
        banned_reason=seller.banned_reason,
        banned_at=seller.banned_at,
        bank_name=seller.bank_name,
        bank_account_holder=seller.bank_account_holder,
        bank_account_last4=seller.bank_account_last4,
        has_kyc_anchor=seller.has_kyc_anchor,
    )


def get_current_seller(authorization: Optional[str] = Header(default=None)) -> SellerProfile:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Seller sign-in required.")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or not payload.get("sub") or payload.get("role", "seller") != "seller":
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    seller = store.get_seller_by_id(str(payload["sub"]))
    if not seller:
        raise HTTPException(status_code=401, detail="Seller account not found.")
    if seller.account_status == "banned_fraud":
        raise HTTPException(
            status_code=403,
            detail=f"Account permanently restricted: {seller.banned_reason or 'Fraud policy violation'}.",
        )
    return _to_seller_profile(seller)


def get_optional_buyer(authorization: Optional[str] = Header(default=None)) -> Optional[BuyerProfile]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or payload.get("role") != "buyer":
        return None
    return BuyerProfile(
        id=str(payload.get("sub", "")),
        full_name=str(payload.get("name", "Verified Buyer")),
        email=str(payload.get("email", "")),
        avatar_url=payload.get("avatar") or None,
        email_verified=True,
        created_at="",
    )


def require_admin(x_admin_key: Optional[str] = Header(default=None)) -> None:
    expected = os.getenv("ADMIN_SECRET", "").strip() or "zeroagent-admin-demo-key"
    if not x_admin_key or not hmac.compare_digest(x_admin_key.strip(), expected):
        raise HTTPException(status_code=403, detail="Invalid moderator key.")


def _assert_listing_owner(listing: Listing, seller: SellerProfile) -> None:
    owner_id = listing.owner_id or DEMO_SELLER_ID
    if owner_id != seller.id:
        raise HTTPException(
            status_code=403,
            detail="You can only view or modify properties belonging to your own seller account.",
        )


@app.post("/api/auth/register", response_model=AuthResponse)
def register_seller(req: SellerRegisterRequest) -> AuthResponse:
    email_clean = req.email.strip().lower()
    if "@" not in email_clean:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    bl_hit = store.check_blacklist(email=email_clean, phone=req.phone)
    if bl_hit:
        raise HTTPException(
            status_code=403,
            detail="Registration blocked: supplied email or phone matches a permanently banned fraud record.",
        )
    if store.get_seller_by_email(email_clean):
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please sign in.")

    record = SellerRecord(
        id=f"sel-{uuid.uuid4().hex[:10]}",
        full_name=req.full_name.strip(),
        email=email_clean,
        phone=normalize_phone(req.phone) or req.phone.strip(),
        created_at=datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        password_hash=hash_password(req.password),
    )
    store.create_seller(record)
    profile = _to_seller_profile(record)
    return AuthResponse(access_token=create_access_token(profile), seller=profile)


@app.post("/api/auth/login", response_model=AuthResponse)
def login_seller(req: SellerLoginRequest) -> AuthResponse:
    record = store.get_seller_by_email(req.email)
    if not record or not verify_password(req.password, record.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if record.account_status == "banned_fraud":
        raise HTTPException(
            status_code=403,
            detail=f"Account permanently banned: {record.banned_reason or 'Anti-Impersonation Policy Violation'}.",
        )
    profile = _to_seller_profile(record)
    return AuthResponse(access_token=create_access_token(profile), seller=profile)


@app.get("/api/auth/me", response_model=SellerProfile)
def get_me(current_seller: SellerProfile = Depends(get_current_seller)) -> SellerProfile:
    return current_seller


@app.post("/api/auth/google", response_model=BuyerAuthResponse)
def google_buyer_signin(req: GoogleAuthRequest) -> BuyerAuthResponse:
    """Buyer-only Google One Tap sign-in (never grants Landlord/Seller dashboard upload rights)."""
    try:
        idinfo = verify_google_id_token(req.credential)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Google token verification failed: {exc}")

    email = str(idinfo.get("email", "")).strip().lower()
    if store.check_blacklist(email=email):
        raise HTTPException(status_code=403, detail="This Google account is restricted on ZeroAgent NG.")

    buyer = BuyerProfile(
        id=f"buy-{str(idinfo.get('sub', uuid.uuid4().hex[:12]))[:16]}",
        full_name=str(idinfo.get("name") or email.split("@")[0]),
        email=email,
        avatar_url=idinfo.get("picture"),
        email_verified=True,
        created_at=datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
    )
    return BuyerAuthResponse(access_token=create_buyer_token(buyer), buyer=buyer)


@app.get("/api/auth/buyer/me", response_model=BuyerProfile)
def get_buyer_me(buyer: Optional[BuyerProfile] = Depends(get_optional_buyer)) -> BuyerProfile:
    if not buyer:
        raise HTTPException(status_code=401, detail="Buyer sign-in required.")
    return buyer


@app.get("/api/landlord/challenge-code")
def issue_landlord_challenge_code(
    current_seller: SellerProfile = Depends(get_current_seller),
) -> dict:
    return {
        "challenge_code": generate_challenge_code(),
        "seller_id": current_seller.id,
        "instruction": "Show this handwritten code + unlock/walk through the front door into the interior + show PHED/IKEDC meter in your >=10s video.",
    }


@app.get("/api/landlord/listings", response_model=list[Listing])
def list_my_landlord_listings(
    current_seller: SellerProfile = Depends(get_current_seller),
) -> list[Listing]:
    return store.list_by_owner(current_seller.id)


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
def update_listing_status(
    listing_id: str,
    payload: ListingStatusUpdate,
    current_seller: SellerProfile = Depends(get_current_seller),
) -> Listing:
    existing = store.get_by_id(listing_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Listing not found")
    _assert_listing_owner(existing, current_seller)
    updated = store.update_status(listing_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Listing not found")
    return updated


@app.delete("/api/listings/{listing_id}")
def delete_listing(
    listing_id: str,
    current_seller: SellerProfile = Depends(get_current_seller),
) -> dict:
    existing = store.get_by_id(listing_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Listing not found")
    _assert_listing_owner(existing, current_seller)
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


async def _execute_verify_and_publish(
    *,
    title: str,
    description: str,
    pidgin_summary: str,
    state: str,
    lga: str,
    neighborhood: str,
    deal_type: DealType,
    property_type: str,
    bedrooms: int,
    land_size_sqm: Optional[int],
    price_ngn: int,
    landlord_name: str,
    landlord_phone: str,
    is_distress_or_scrap: bool,
    amenities_json: str,
    submitted_doc_types_json: str,
    document_text_or_notes: str,
    challenge_code: str,
    bank_name: str,
    bank_account_number: str,
    bank_account_holder: str,
    owner_id_number: str,
    property_photos: list[UploadFile],
    document_photos: list[UploadFile],
    walkthrough_video: Optional[UploadFile],
    current_seller: SellerProfile,
    emit: Optional[Callable[[str, str, int], None]] = None,
) -> Listing:
    if current_seller.account_status == "suspended_review":
        raise HTTPException(
            status_code=403,
            detail="Your account is currently suspended under anti-fraud review and cannot publish new listings.",
        )

    def _notify(stage: str, label: str, percent: int) -> None:
        if emit:
            emit(stage, label, percent)

    _notify("blacklist", "Securing uploads & checking anti-fraud blacklist...", 15)

    bank_clean = "".join(ch for ch in bank_account_number if ch.isdigit())
    bank_hash = hash_sensitive_identifier("bank_account", f"{bank_name}:{bank_clean}") if bank_clean else ""
    bank_last4 = bank_clean[-4:] if len(bank_clean) >= 4 else None
    id_hash = hash_sensitive_identifier("id_number", owner_id_number) if owner_id_number.strip() else ""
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
        _notify("video", "Verifying walkthrough video & proof code (ZA-XXXX)...", 34)
        vid_bytes = await walkthrough_video.read()
        if vid_bytes:
            if len(vid_bytes) > 25 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Walkthrough video must be 25 MB or smaller.")
            video_url = store.save_upload(vid_bytes, walkthrough_video.filename, folder="videos")
    else:
        _notify("video", "Walkthrough video optional (using image & document checks)...", 34)

    if not saved_urls:
        if deal_type == DealType.BUY_LAND:
            saved_urls = ["/images/listings/akpabuyo-land.jpg"]
        elif deal_type == DealType.BUY_HOUSE:
            saved_urls = ["/images/listings/calabar-bungalow.jpg"]
        elif is_distress_or_scrap:
            saved_urls = ["/images/listings/calabar-fixer.jpg"]
        else:
            saved_urls = ["/images/listings/ikorodu-flat.jpg"]

    bl_hit = store.check_blacklist(
        email=current_seller.email,
        phone=landlord_phone,
        id_hash=id_hash,
        bank_hash=bank_hash,
        photo_hashes=photo_hashes,
    )
    if bl_hit:
        store.ban_seller_permanently(
            current_seller.id,
            f"Matched permanent blacklist ({bl_hit.kind}): {bl_hit.reason}",
        )
        raise HTTPException(
            status_code=403,
            detail=f"Account permanently blocked: supplied {bl_hit.kind} or photo matches a blacklisted fraud record.",
        )

    effective_desc = description.strip() or f"{title.strip()} in {neighborhood or lga}, {state}."
    effective_neighborhood = neighborhood.strip() or lga.strip() or state.strip()

    dup_title = store.find_duplicate_photo(photo_hashes)
    loop = asyncio.get_running_loop()
    report, visibility = await loop.run_in_executor(
        None,
        lambda: ai_engine.verify_listing(
            title=title,
            description=effective_desc,
            state=state,
            lga=lga,
            neighborhood=effective_neighborhood,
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
            bank_account_holder=bank_account_holder,
            challenge_code=challenge_code,
            on_progress=_notify,
        ),
    )

    seller_rec = store.get_seller_by_id(current_seller.id)
    if seller_rec and (bank_hash or id_hash or bank_account_holder.strip()):
        store.update_seller(
            seller_rec.model_copy(
                update={
                    "bank_name": bank_name.strip() or seller_rec.bank_name,
                    "bank_account_holder": bank_account_holder.strip() or seller_rec.bank_account_holder,
                    "bank_account_last4": bank_last4 or seller_rec.bank_account_last4,
                    "bank_account_hash": bank_hash or seller_rec.bank_account_hash,
                    "id_number_hash": id_hash or seller_rec.id_number_hash,
                    "has_kyc_anchor": bool(
                        (bank_hash or seller_rec.bank_account_hash) and (id_hash or seller_rec.id_number_hash)
                    ),
                }
            )
        )

    if report.tier.value == "High Scam Risk — Quarantined" and not property_photos:
        saved_urls = ["/uploads/samples/ajah-scam-demo.svg"]

    price_unit = "outright" if deal_type in {DealType.BUY_HOUSE, DealType.BUY_LAND} else "per_year"
    listing_id = f"vs-{state[:3].lower().replace(' ', '')}-{uuid.uuid4().hex[:6]}"

    listing = Listing(
        id=listing_id,
        title=title.strip(),
        description=effective_desc,
        pidgin_summary=pidgin_summary.strip() or f"Direct listing in {effective_neighborhood}, {lga} ({state}) with zero agent fee.",
        state=state.strip(),
        lga=lga.strip(),
        neighborhood=effective_neighborhood,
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
        owner_id=current_seller.id,
        challenge_code=challenge_code.strip() or None,
        bank_name=bank_name.strip() or current_seller.bank_name,
        bank_account_holder=bank_account_holder.strip() or current_seller.bank_account_holder,
        bank_account_last4=bank_last4 or current_seller.bank_account_last4,
        bank_account_hash=bank_hash or None,
        id_number_hash=id_hash or None,
        visibility=visibility,  # type: ignore[arg-type]
        created_at=datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        verification=report,
    )
    return store.add_listing(listing)


def _stream_pipeline(coro_factory):
    async def event_generator():
        queue: asyncio.Queue[Optional[dict]] = asyncio.Queue()
        loop = asyncio.get_running_loop()

        def thread_safe_emit(stage: str, label: str, percent: int) -> None:
            loop.call_soon_threadsafe(
                queue.put_nowait,
                {"stage": stage, "label": label, "percent": percent},
            )

        async def runner():
            try:
                created = await coro_factory(thread_safe_emit)
                await queue.put(
                    {
                        "stage": "complete",
                        "label": "Completed — Verification report ready!",
                        "percent": 100,
                        "listing": created.model_dump(mode="json"),
                    }
                )
            except HTTPException as exc:
                await queue.put({"stage": "error", "detail": str(exc.detail), "percent": 100})
            except Exception as exc:
                await queue.put({"stage": "error", "detail": str(exc), "percent": 100})
            finally:
                await queue.put(None)

        task = asyncio.create_task(runner())
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                yield (json.dumps(item) + "\n").encode("utf-8")
        finally:
            if not task.done():
                task.cancel()

    return StreamingResponse(event_generator(), media_type="application/x-ndjson")


@app.post("/api/listings/verify-and-publish", response_model=Listing)
async def verify_and_publish_listing(
    title: str = Form(...),
    description: str = Form(""),
    pidgin_summary: str = Form(""),
    state: str = Form(...),
    lga: str = Form(""),
    neighborhood: str = Form(""),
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
    challenge_code: str = Form(""),
    bank_name: str = Form(""),
    bank_account_number: str = Form(""),
    bank_account_holder: str = Form(""),
    owner_id_number: str = Form(""),
    property_photos: list[UploadFile] = File(default=[]),
    document_photos: list[UploadFile] = File(default=[]),
    walkthrough_video: Optional[UploadFile] = File(default=None),
    current_seller: SellerProfile = Depends(get_current_seller),
) -> Listing:
    return await _execute_verify_and_publish(
        title=title,
        description=description,
        pidgin_summary=pidgin_summary,
        state=state,
        lga=lga,
        neighborhood=neighborhood,
        deal_type=deal_type,
        property_type=property_type,
        bedrooms=bedrooms,
        land_size_sqm=land_size_sqm,
        price_ngn=price_ngn,
        landlord_name=landlord_name,
        landlord_phone=landlord_phone,
        is_distress_or_scrap=is_distress_or_scrap,
        amenities_json=amenities_json,
        submitted_doc_types_json=submitted_doc_types_json,
        document_text_or_notes=document_text_or_notes,
        challenge_code=challenge_code,
        bank_name=bank_name,
        bank_account_number=bank_account_number,
        bank_account_holder=bank_account_holder,
        owner_id_number=owner_id_number,
        property_photos=property_photos,
        document_photos=document_photos,
        walkthrough_video=walkthrough_video,
        current_seller=current_seller,
    )


@app.post("/api/listings/verify-and-publish-stream")
async def verify_and_publish_listing_stream(
    title: str = Form(...),
    description: str = Form(""),
    pidgin_summary: str = Form(""),
    state: str = Form(...),
    lga: str = Form(""),
    neighborhood: str = Form(""),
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
    challenge_code: str = Form(""),
    bank_name: str = Form(""),
    bank_account_number: str = Form(""),
    bank_account_holder: str = Form(""),
    owner_id_number: str = Form(""),
    property_photos: list[UploadFile] = File(default=[]),
    document_photos: list[UploadFile] = File(default=[]),
    walkthrough_video: Optional[UploadFile] = File(default=None),
    current_seller: SellerProfile = Depends(get_current_seller),
):
    return _stream_pipeline(
        lambda emit: _execute_verify_and_publish(
            title=title,
            description=description,
            pidgin_summary=pidgin_summary,
            state=state,
            lga=lga,
            neighborhood=neighborhood,
            deal_type=deal_type,
            property_type=property_type,
            bedrooms=bedrooms,
            land_size_sqm=land_size_sqm,
            price_ngn=price_ngn,
            landlord_name=landlord_name,
            landlord_phone=landlord_phone,
            is_distress_or_scrap=is_distress_or_scrap,
            amenities_json=amenities_json,
            submitted_doc_types_json=submitted_doc_types_json,
            document_text_or_notes=document_text_or_notes,
            challenge_code=challenge_code,
            bank_name=bank_name,
            bank_account_number=bank_account_number,
            bank_account_holder=bank_account_holder,
            owner_id_number=owner_id_number,
            property_photos=property_photos,
            document_photos=document_photos,
            walkthrough_video=walkthrough_video,
            current_seller=current_seller,
            emit=emit,
        )
    )


async def _execute_reverify(
    *,
    listing_id: str,
    title: Optional[str],
    description: Optional[str],
    price_ngn: Optional[int],
    submitted_doc_types_json: Optional[str],
    document_text_or_notes: str,
    property_photos: list[UploadFile],
    document_photos: list[UploadFile],
    walkthrough_video: Optional[UploadFile],
    current_seller: SellerProfile,
    emit: Optional[Callable[[str, str, int], None]] = None,
) -> Listing:
    def _notify(stage: str, label: str, percent: int) -> None:
        if emit:
            emit(stage, label, percent)

    existing = store.get_by_id(listing_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Listing not found")
    _assert_listing_owner(existing, current_seller)
    if current_seller.account_status == "suspended_review":
        raise HTTPException(
            status_code=403,
            detail="Account is suspended pending anti-fraud review and cannot publish listings.",
        )

    _notify("blacklist", "Re-checking anti-fraud blacklist & updated media...", 15)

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
        _notify("video", "Verifying updated walkthrough video...", 34)
        vid_bytes = await walkthrough_video.read()
        if vid_bytes:
            if len(vid_bytes) > 25 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Walkthrough video must be 25 MB or smaller.")
            video_url = store.save_upload(vid_bytes, walkthrough_video.filename, folder="videos")
    else:
        _notify("video", "Checking existing walkthrough video status...", 34)

    bl_hit = store.check_blacklist(
        email=current_seller.email,
        phone=existing.landlord_phone,
        id_hash=existing.id_number_hash or "",
        bank_hash=existing.bank_account_hash or "",
        photo_hashes=photo_hashes,
    )
    if bl_hit:
        store.ban_seller_permanently(
            current_seller.id,
            f"Matched permanent blacklist on re-verify ({bl_hit.kind}): {bl_hit.reason}",
        )
        raise HTTPException(
            status_code=403,
            detail=f"Account permanently blocked: supplied {bl_hit.kind} or photo matches a blacklisted fraud record.",
        )

    dup_title = store.find_duplicate_photo(photo_hashes, exclude_listing_id=existing.id)
    loop = asyncio.get_running_loop()
    report, visibility = await loop.run_in_executor(
        None,
        lambda: ai_engine.verify_listing(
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
            bank_account_holder=existing.bank_account_holder or "",
            challenge_code=existing.challenge_code or "",
            on_progress=_notify,
        ),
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
    current_seller: SellerProfile = Depends(get_current_seller),
) -> Listing:
    return await _execute_reverify(
        listing_id=listing_id,
        title=title,
        description=description,
        price_ngn=price_ngn,
        submitted_doc_types_json=submitted_doc_types_json,
        document_text_or_notes=document_text_or_notes,
        property_photos=property_photos,
        document_photos=document_photos,
        walkthrough_video=walkthrough_video,
        current_seller=current_seller,
    )


@app.post("/api/listings/{listing_id}/reverify-stream")
async def reverify_listing_stream(
    listing_id: str,
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    price_ngn: Optional[int] = Form(None),
    submitted_doc_types_json: Optional[str] = Form(None),
    document_text_or_notes: str = Form(""),
    property_photos: list[UploadFile] = File(default=[]),
    document_photos: list[UploadFile] = File(default=[]),
    walkthrough_video: Optional[UploadFile] = File(default=None),
    current_seller: SellerProfile = Depends(get_current_seller),
):
    return _stream_pipeline(
        lambda emit: _execute_reverify(
            listing_id=listing_id,
            title=title,
            description=description,
            price_ngn=price_ngn,
            submitted_doc_types_json=submitted_doc_types_json,
            document_text_or_notes=document_text_or_notes,
            property_photos=property_photos,
            document_photos=document_photos,
            walkthrough_video=walkthrough_video,
            current_seller=current_seller,
            emit=emit,
        )
    )


@app.post("/api/agreements/generate", response_model=AgreementResponse)
def generate_agreement(req: AgreementRequest) -> AgreementResponse:
    listing = store.get_by_id(req.listing_id)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    return ai_engine.generate_agreement(listing, req)


@app.post("/api/fraud/report")
def submit_fraud_report(
    req: FraudReportRequest,
    request: Request,
    buyer: Optional[BuyerProfile] = Depends(get_optional_buyer),
) -> dict:
    listing = store.get_by_id(req.listing_id)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")

    if buyer:
        fp_raw = f"buyer:{buyer.email.lower()}"
        effective_req = req.model_copy(
            update={
                "reporter_name": req.reporter_name or buyer.full_name,
                "reporter_email": req.reporter_email or buyer.email,
            }
        )
    else:
        client_ip = request.client.host if request.client else "unknown"
        ua = request.headers.get("user-agent", "")
        email_or_ip = req.reporter_email.strip().lower() or f"{client_ip}:{ua[:40]}"
        fp_raw = f"anon:{email_or_ip}"
        effective_req = req

    fp_hash = hashlib.sha256(fp_raw.encode("utf-8")).hexdigest()[:20]
    record, auto_quarantined, already_reported = store.record_fraud_report(
        effective_req, listing, fp_hash
    )
    return {
        "recorded": not already_reported,
        "already_reported": already_reported,
        "auto_quarantined": auto_quarantined,
        "report_id": record.id,
        "message": (
            "You already submitted a report on this property; our team has logged it."
            if already_reported
            else (
                "Listing automatically removed from public marketplace pending fraud investigation."
                if auto_quarantined
                else "Fraud report recorded. Two independent buyer reports automatically quarantine any listing."
            )
        ),
    }


@app.get("/api/admin/fraud-queue")
def get_admin_fraud_queue(_: None = Depends(require_admin)) -> dict:
    reports = store.list_fraud_reports()
    blacklist = store.list_blacklist()
    all_listings = store.list_all_including_quarantined()
    flagged_listings = [
        x
        for x in all_listings
        if (x.fraud_report_count or 0) > 0 or x.verification.tier.value == "High Scam Risk — Quarantined"
    ]
    seller_ids = {r.seller_id for r in reports} | {x.owner_id or DEMO_SELLER_ID for x in flagged_listings}
    sellers = {}
    for sid in seller_ids:
        rec = store.get_seller_by_id(sid)
        if rec:
            sellers[sid] = _to_seller_profile(rec).model_dump(mode="json")

    return {
        "reports": [r.model_dump(mode="json") for r in reports],
        "flagged_listings": [x.model_dump(mode="json") for x in flagged_listings],
        "sellers": sellers,
        "blacklist_count": len(blacklist),
        "blacklist_entries": [b.model_dump(mode="json") for b in blacklist],
    }


@app.post("/api/admin/ban-seller/{seller_id}")
def admin_ban_seller(
    seller_id: str,
    req: AdminBanRequest,
    _: None = Depends(require_admin),
) -> dict:
    banned = store.ban_seller_permanently(seller_id, req.reason, listing_id=req.listing_id)
    if not banned:
        raise HTTPException(status_code=404, detail="Seller not found")
    return {
        "banned": True,
        "seller": _to_seller_profile(banned).model_dump(mode="json"),
        "blacklist_count": len(store.list_blacklist()),
    }


@app.post("/api/admin/clear-seller/{seller_id}")
def admin_clear_seller(
    seller_id: str,
    _: None = Depends(require_admin),
) -> dict:
    restored = store.clear_seller_suspension(seller_id)
    if not restored:
        raise HTTPException(status_code=404, detail="Seller not found")
    return {
        "restored": restored.account_status == "active",
        "seller": _to_seller_profile(restored).model_dump(mode="json"),
    }
