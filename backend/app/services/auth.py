"""Lightweight password hashing & HMAC-SHA256 Bearer token auth (stdlib only)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

from app.models import BuyerProfile, SellerProfile

DEMO_SELLER_ID = "demo-seller-001"
DEMO_SELLER_EMAIL = "demo.seller@zeroagent.ng"
DEMO_SELLER_PASSWORD = "DemoSeller123!"
TOKEN_TTL_SECONDS = 7 * 24 * 3600


def _get_auth_secret() -> bytes:
    secret = (
        os.getenv("AUTH_SECRET", "").strip()
        or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
        or "zeroagent-ng-hackathon-dev-secret"
    )
    return secret.encode("utf-8")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
        dk = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000
        )
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def create_access_token(seller: SellerProfile) -> str:
    payload = {
        "sub": seller.id,
        "email": seller.email,
        "role": "seller",
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    return _sign_payload(payload)


def create_buyer_token(buyer: BuyerProfile) -> str:
    payload = {
        "sub": buyer.id,
        "email": buyer.email,
        "name": buyer.full_name,
        "avatar": buyer.avatar_url or "",
        "role": "buyer",
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    return _sign_payload(payload)


def _sign_payload(payload: dict) -> str:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(_get_auth_secret(), b64.encode("ascii"), hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")
    return f"{b64}.{sig_b64}"


def decode_access_token(token: str) -> Optional[dict]:
    try:
        b64, sig_b64 = token.strip().split(".", 1)
        expected_sig = hmac.new(
            _get_auth_secret(), b64.encode("ascii"), hashlib.sha256
        ).digest()
        expected_b64 = base64.urlsafe_b64encode(expected_sig).decode("ascii").rstrip("=")
        if not hmac.compare_digest(sig_b64, expected_b64):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def verify_google_id_token(credential: str) -> dict:
    """Verify Google One Tap JWT credential using google-auth public keys."""
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token as google_id_token

    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip() or None
    idinfo = google_id_token.verify_oauth2_token(
        credential,
        google_requests.Request(),
        audience=client_id,
    )
    issuer = str(idinfo.get("iss", ""))
    if issuer not in {"accounts.google.com", "https://accounts.google.com"}:
        raise ValueError("Invalid Google token issuer")
    if not idinfo.get("email_verified") or not idinfo.get("email"):
        raise ValueError("Google account email is not verified")
    return idinfo


def normalize_phone(phone: str) -> str:
    """Canonicalize Nigerian & international phone numbers (+234803...) so bans cannot be bypassed with spacing/080."""
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if not digits:
        return ""
    if digits.startswith("234") and len(digits) >= 13:
        return f"+{digits}"
    if digits.startswith("0") and len(digits) == 11:
        return f"+234{digits[1:]}"
    return f"+{digits}"


def hash_sensitive_identifier(kind: str, raw_value: str) -> str:
    """One-way normalized SHA-256 hash for NIN / bank account / device blacklist matching."""
    cleaned = "".join(ch.lower() for ch in (raw_value or "") if ch.isalnum())
    if not cleaned:
        return ""
    digest = hashlib.sha256(f"za:{kind}:{cleaned}".encode("utf-8")).hexdigest()[:24]
    return f"{kind}:{digest}"


def generate_challenge_code() -> str:
    """Generate a single-use 6-char walkthrough proof code like ZA-4829."""
    digits = 1000 + secrets.randbelow(9000)
    return f"ZA-{digits}"
