import asyncio
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from PIL import Image

from app import main as app_main
from app.data.nigeria_benchmarks import find_benchmark
from app.models import (
    AdminBanRequest,
    AgreementRequest,
    DealType,
    DraftAnalysisRequest,
    FraudReportRequest,
    GoogleAuthRequest,
    ListingStatusUpdate,
    SellerLoginRequest,
    SellerRegisterRequest,
    VerificationTier,
)
from app.services.ai_engine import VeriShelterAI
from app.services.auth import DEMO_SELLER_EMAIL, DEMO_SELLER_ID, DEMO_SELLER_PASSWORD
from app.storage import ListingStore, compute_photo_hashes


def make_test_png(color=(30, 120, 80), size=(240, 240)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


class TestVeriShelterBackend(unittest.TestCase):
    def setUp(self) -> None:
        self._env_patch = patch.dict(
            "os.environ",
            {
                "SUPABASE_URL": "",
                "SUPABASE_SERVICE_ROLE_KEY": "",
                "GEMINI_API_KEY": "",
            },
        )
        self._env_patch.start()
        self.addCleanup(self._env_patch.stop)
        self.tmp = tempfile.TemporaryDirectory()
        self.store = ListingStore(
            data_dir=Path(self.tmp.name) / "data",
            uploads_dir=Path(self.tmp.name) / "uploads",
        )
        self.ai = VeriShelterAI()

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_seed_listings_present_including_buy_house(self) -> None:
        all_items = self.store.list_all_including_quarantined()
        public_items = self.store.list_all()
        self.assertEqual(len(all_items), 7)
        self.assertEqual(len(public_items), 6)
        self.assertTrue(any(x.deal_type == DealType.BUY_HOUSE for x in public_items))

    def test_draft_analysis_pidgin_scrap(self) -> None:
        res = self.ai.analyze_draft(
            DraftAnalysisRequest(
                raw_input="2 bedroom flat for Ikot Ansa Calabar 240k urgent distress roof need small repair"
            )
        )
        self.assertEqual(res.detected_state, "Cross River")
        self.assertEqual(res.detected_deal_type, DealType.RENT_TO_FIX)
        self.assertEqual(res.suggested_price_ngn, 240_000)
        self.assertGreater(res.agent_fee_saved_ngn, 0)
        self.assertGreater(res.repair_estimate.estimated_cost_ngn, 0)

    def test_non_property_photo_held_privately_with_policy_code(self) -> None:
        fake_gemini = {
            "is_valid_real_estate_photo": False,
            "detected_photo_subject": "sneaker on wooden table",
            "is_screenshot_or_downloaded": False,
            "matches_claimed_property_type": False,
            "watermark_or_reused_detected": False,
            "dispute_or_demolition_sign_detected": False,
            "authentic_appearance": True,
            "detected_condition": "Move-in Ready",
            "photo_notes": "Image shows footwear, not a building.",
            "is_valid_document_image": True,
            "extracted_owner_name": "Emeka Obi",
            "extracted_location": "Enugu",
            "extracted_reference_id": "ENU-101",
            "name_matches_landlord": True,
            "location_matches_listing": True,
            "doc_notes": "Owner matched.",
            "repair_cost_ngn": 0,
            "repair_checklist": [],
        }
        img_bytes = make_test_png()
        with patch.object(self.ai, "_call_gemini_json", return_value=fake_gemini):
            report, visibility = self.ai.verify_listing(
                title="2-Bedroom Flat — Enugu",
                description="Clean 2-bedroom flat in Enugu",
                state="Enugu",
                lga="Enugu North",
                neighborhood="Independence Layout",
                deal_type=DealType.RENT,
                property_type="2-Bedroom Flat",
                bedrooms=2,
                price_ngn=420_000,
                landlord_name="Emeka Obi",
                submitted_doc_types=["NIN Slip"],
                document_text_or_notes="Owner: Emeka Obi",
                is_distress_or_scrap=False,
                property_images=[(img_bytes, "image/png")],
                doc_images=[],
            )
        self.assertEqual(visibility, "landlord_only")
        self.assertTrue(any(v.code == "POL-01_NON_PROPERTY_PHOTO" for v in report.policy_violations))
        self.assertEqual(report.photo_audit.detected_photo_subject, "sneaker on wooden table")

    def test_checkboxes_without_real_doc_evidence_held_privately(self) -> None:
        report, visibility = self.ai.verify_listing(
            title="Self-Con in Calabar",
            description="Clean room near UNICAL",
            state="Cross River",
            lga="Calabar South",
            neighborhood="Goldie",
            deal_type=DealType.RENT,
            property_type="Self-Contained",
            bedrooms=1,
            price_ngn=200_000,
            landlord_name="Bassey Etim",
            submitted_doc_types=["NIN Slip", "PHED Utility Bill"],
            document_text_or_notes="",
            is_distress_or_scrap=False,
            property_images=[],
            doc_images=[],
        )
        self.assertEqual(visibility, "landlord_only")
        self.assertFalse(report.document_audit.has_real_document_evidence)
        self.assertTrue(any(v.code == "POL-03_DOC_OR_IDENTITY_MISMATCH" for v in report.policy_violations))

    def test_scam_quarantine_and_duplicate_photo_hash(self) -> None:
        report, visibility = self.ai.verify_listing(
            title="Giveaway 3-bed Duplex Ajah pay inspection fee first",
            description="Pay 20k inspection fee before viewing. Cropped screenshot from jiji.",
            state="Lagos",
            lga="Eti-Osa",
            neighborhood="Ajah / Sangotedo",
            deal_type=DealType.RENT,
            property_type="3-Bedroom Duplex",
            bedrooms=3,
            price_ngn=250_000,
            landlord_name="Fake Agent",
            submitted_doc_types=["Unverified Screenshot"],
            document_text_or_notes="Owner: Real Estate Ltd, Address: Victoria Island",
            is_distress_or_scrap=False,
            property_images=[],
            doc_images=[],
        )
        self.assertEqual(report.tier, VerificationTier.QUARANTINED)
        self.assertEqual(visibility, "landlord_only")
        self.assertLess(report.trust_score, 45)

        hashes = compute_photo_hashes(make_test_png())
        self.assertTrue(any(h.startswith("sha256:") for h in hashes))
        self.assertTrue(any(h.startswith("ahash:") for h in hashes))

    def test_dynamic_state_benchmark_and_smart_search(self) -> None:
        enugu_bm = find_benchmark("Enugu", "Enugu North", "Independence Layout")
        self.assertEqual(enugu_bm["state"], "Enugu")
        items = self.store.list_all()
        _, _, _, results = self.ai.smart_search("cheap land akpabuyo under 1m", items)
        self.assertTrue(any("akpabuyo" in x.lga.lower() for x in results))
        agr = self.ai.generate_agreement(
            items[0],
            AgreementRequest(listing_id=items[0].id, buyer_or_tenant_name="Iniobong Ekpo"),
        )
        self.assertIn("Iniobong Ekpo", agr.english_agreement)
        self.assertGreaterEqual(len(agr.due_diligence_checklist), 4)

    def test_walkthrough_video_bonus_and_storage(self) -> None:
        report, _ = self.ai.verify_listing(
            title="Direct 2-Bed Flat — Marian",
            description="Clean flat with video tour",
            state="Cross River",
            lga="Calabar Municipal",
            neighborhood="Marian",
            deal_type=DealType.RENT,
            property_type="2-Bedroom Flat",
            bedrooms=2,
            price_ngn=540_000,
            landlord_name="Ekaette Henshaw",
            submitted_doc_types=["C of O"],
            document_text_or_notes="Owner: Ekaette Henshaw | Ref: CRS-COFO-1109",
            is_distress_or_scrap=False,
            property_images=[],
            doc_images=[],
            has_walkthrough_video=True,
        )
        self.assertTrue(report.photo_audit.has_walkthrough_video)
        self.assertTrue(any("Walkthrough Video" in f.title for f in report.flags))
        saved_vid = self.store.save_upload(b"fake-video-bytes", "tour.mp4", folder="videos")
        self.assertTrue(saved_vid.endswith(".mp4"))

    def test_seller_auth_isolation_and_sales_tracking(self) -> None:
        with patch.object(app_main, "store", self.store):
            # 1. Demo seller is auto-seeded and owns seed listings
            demo_auth = app_main.login_seller(
                SellerLoginRequest(email=DEMO_SELLER_EMAIL, password=DEMO_SELLER_PASSWORD)
            )
            self.assertEqual(demo_auth.seller.id, DEMO_SELLER_ID)
            demo_owned = app_main.list_my_landlord_listings(current_seller=demo_auth.seller)
            self.assertGreaterEqual(len(demo_owned), 6)

            # 2. Register two independent sellers
            auth_a = app_main.register_seller(
                SellerRegisterRequest(
                    full_name="Chief Eyo Bassey",
                    email="eyo@example.com",
                    phone="+2348031112222",
                    password="Password123!",
                )
            )
            auth_b = app_main.register_seller(
                SellerRegisterRequest(
                    full_name="Mrs Shade Adeyemi",
                    email="shade@example.com",
                    phone="+2348039998888",
                    password="Password456!",
                )
            )

            # Token roundtrip resolves back to Seller A
            resolved_a = app_main.get_current_seller(f"Bearer {auth_a.access_token}")
            self.assertEqual(resolved_a.id, auth_a.seller.id)

            # Wrong password fails with 401
            with self.assertRaises(HTTPException) as bad_pw:
                app_main.login_seller(
                    SellerLoginRequest(email="eyo@example.com", password="WrongPassword")
                )
            self.assertEqual(bad_pw.exception.status_code, 401)

            # 3. Seller A's listing is visible only to Seller A, never Seller B
            base = self.store.list_all()[0]
            listing_a = base.model_copy(
                update={
                    "id": "vs-crs-seller-a-1",
                    "owner_id": auth_a.seller.id,
                    "landlord_name": auth_a.seller.full_name,
                    "title": "Chief Eyo Direct Flat",
                }
            )
            self.store.add_listing(listing_a)

            a_listings = app_main.list_my_landlord_listings(current_seller=auth_a.seller)
            b_listings = app_main.list_my_landlord_listings(current_seller=auth_b.seller)
            self.assertEqual([x.id for x in a_listings], ["vs-crs-seller-a-1"])
            self.assertEqual(b_listings, [])

            # 4. Cross-seller status update or delete fails with HTTP 403
            with self.assertRaises(HTTPException) as ctx_status:
                app_main.update_listing_status(
                    "vs-crs-seller-a-1",
                    ListingStatusUpdate(status="rented_or_sold"),
                    current_seller=auth_b.seller,
                )
            self.assertEqual(ctx_status.exception.status_code, 403)

            with self.assertRaises(HTTPException) as ctx_del:
                app_main.delete_listing("vs-crs-seller-a-1", current_seller=auth_b.seller)
            self.assertEqual(ctx_del.exception.status_code, 403)

            # 5. Owner marks closed -> sets closed_at; relisting clears closed_at
            closed = app_main.update_listing_status(
                "vs-crs-seller-a-1",
                ListingStatusUpdate(status="rented_or_sold"),
                current_seller=auth_a.seller,
            )
            self.assertEqual(closed.status, "rented_or_sold")
            self.assertIsNotNone(closed.closed_at)

            reopened = app_main.update_listing_status(
                "vs-crs-seller-a-1",
                ListingStatusUpdate(status="available"),
                current_seller=auth_a.seller,
            )
            self.assertEqual(reopened.status, "available")
            self.assertIsNone(reopened.closed_at)

    def test_anti_fraud_blacklist_bank_lock_and_buyer_google_isolation(self) -> None:
        # 1. Bank holder mismatch triggers private hold
        mismatch_report, mismatch_vis = self.ai.verify_listing(
            title="1-Bed Direct Flat",
            description="Clean flat directly from owner in Calabar.",
            state="Cross River",
            lga="Calabar Municipal",
            neighborhood="Marian / State Housing",
            deal_type=DealType.RENT,
            property_type="1-Bedroom Flat",
            bedrooms=1,
            price_ngn=320000,
            landlord_name="Chief Eyo Bassey",
            submitted_doc_types=["PHED / IKEDC Utility Bill"],
            document_text_or_notes="Bill ref 401122",
            is_distress_or_scrap=False,
            property_images=[(make_test_png((20, 90, 60)), "image/png")],
            doc_images=[],
            has_walkthrough_video=True,
            bank_account_holder="Totally Different Syndicate Ltd",
            challenge_code="ZA-4829",
        )
        self.assertEqual(mismatch_vis, "landlord_only")
        self.assertTrue(
            any(v.code == "POL-06_BANK_HOLDER_MISMATCH" for v in mismatch_report.policy_violations)
        )

        # Isolate store from any live Supabase env while testing permanent ban & buyer Google token
        with patch.dict("os.environ", {"SUPABASE_URL": "", "SUPABASE_SERVICE_ROLE_KEY": ""}):
            local_store = ListingStore(
                data_dir=Path(self.tmp.name) / "af_data",
                uploads_dir=Path(self.tmp.name) / "af_uploads",
            )
            with patch.object(app_main, "store", local_store):
                # 2. Register scammer & add listing with stolen photo hash
                scam_auth = app_main.register_seller(
                    SellerRegisterRequest(
                        full_name="Fake Landlord",
                        email="scammer@example.com",
                        phone="08091112222",
                        password="Password123!",
                    )
                )
                stolen_png = make_test_png((88, 99, 110))
                stolen_hashes = compute_photo_hashes(stolen_png)
                base = local_store.list_all()[0]
                scam_listing = base.model_copy(
                    update={
                        "id": "vs-scam-plot-1",
                        "owner_id": scam_auth.seller.id,
                        "landlord_name": scam_auth.seller.full_name,
                        "landlord_phone": scam_auth.seller.phone,
                        "photo_hashes": stolen_hashes,
                        "visibility": "public",
                        "fraud_report_count": 0,
                    }
                )
                local_store.add_listing(scam_listing)

                # 3. Two independent buyer fraud reports auto-quarantine listing & suspend seller
                _, auto_q1, dup1 = local_store.record_fraud_report(
                    FraudReportRequest(
                        listing_id="vs-scam-plot-1",
                        reason_code="UPFRONT_INSPECTION_FEE",
                        details="Demanded 5000 naira inspection fee before viewing gate.",
                        reporter_email="buyer1@example.com",
                    ),
                    local_store.get_by_id("vs-scam-plot-1"),  # type: ignore[arg-type]
                    "buyer1-fp",
                )
                self.assertFalse(auto_q1)
                self.assertFalse(dup1)

                # Duplicate same reporter fingerprint does not double-count
                _, auto_q_dup, is_dup = local_store.record_fraud_report(
                    FraudReportRequest(
                        listing_id="vs-scam-plot-1",
                        reason_code="UPFRONT_INSPECTION_FEE",
                        details="Trying to report twice from same buyer.",
                    ),
                    local_store.get_by_id("vs-scam-plot-1"),  # type: ignore[arg-type]
                    "buyer1-fp",
                )
                self.assertTrue(is_dup)
                self.assertFalse(auto_q_dup)

                _, auto_q2, _ = local_store.record_fraud_report(
                    FraudReportRequest(
                        listing_id="vs-scam-plot-1",
                        reason_code="WRONG_PROPERTY_IMPERSONATION",
                        details="Took me to an occupied stranger's compound.",
                        reporter_email="buyer2@example.com",
                    ),
                    local_store.get_by_id("vs-scam-plot-1"),  # type: ignore[arg-type]
                    "buyer2-fp",
                )
                self.assertTrue(auto_q2)
                self.assertEqual(local_store.get_by_id("vs-scam-plot-1").visibility, "landlord_only")  # type: ignore[union-attr]
                self.assertEqual(local_store.get_seller_by_id(scam_auth.seller.id).account_status, "suspended_review")  # type: ignore[union-attr]

                # 4. Admin permanently bans seller -> revokes token, blocks +234 phone variant & stolen photos
                ban_res = app_main.admin_ban_seller(
                    scam_auth.seller.id,
                    AdminBanRequest(reason="Confirmed property impersonation"),
                )
                self.assertTrue(ban_res["banned"])

                with self.assertRaises(HTTPException) as revoked_ctx:
                    app_main.get_current_seller(f"Bearer {scam_auth.access_token}")
                self.assertEqual(revoked_ctx.exception.status_code, 403)

                with self.assertRaises(HTTPException) as rereg_ctx:
                    app_main.register_seller(
                        SellerRegisterRequest(
                            full_name="New Alias",
                            email="brandnew@example.com",
                            phone="+234 809 111 2222",
                            password="Password789!",
                        )
                    )
                self.assertEqual(rereg_ctx.exception.status_code, 403)

                self.assertIsNotNone(local_store.check_blacklist(photo_hashes=stolen_hashes))
                self.assertIsNotNone(local_store.find_duplicate_photo(stolen_hashes))

                # 5. Google One Tap buyer login cannot access Seller endpoints
                with patch(
                    "app.main.verify_google_id_token",
                    return_value={
                        "sub": "google-uid-12345",
                        "email": "ada.buyer@gmail.com",
                        "name": "Adaeze Okafor",
                        "picture": "https://example.com/ada.jpg",
                        "email_verified": True,
                    },
                ):
                    buyer_auth = app_main.google_buyer_signin(
                        GoogleAuthRequest(credential="eyJhbGciOiJSUzI1NiJ9.mocked.signature")
                    )
                self.assertEqual(buyer_auth.buyer.email, "ada.buyer@gmail.com")
                with self.assertRaises(HTTPException) as seller_gate:
                    app_main.get_current_seller(f"Bearer {buyer_auth.access_token}")
                self.assertEqual(seller_gate.exception.status_code, 401)

    def test_streaming_verification_progress_events(self) -> None:
        stages: list[tuple[str, int]] = []
        self.ai.verify_listing(
            title="Direct 2-Bed Flat in Enugu",
            description="Clean flat directly from owner in Independence Layout, Enugu.",
            state="Enugu",
            lga="Enugu North",
            neighborhood="Independence Layout",
            deal_type=DealType.RENT,
            property_type="2-Bedroom Flat",
            bedrooms=2,
            price_ngn=600000,
            landlord_name="Chief Nnamdi Okafor",
            submitted_doc_types=["PHED / IKEDC Utility Bill"],
            document_text_or_notes="Bill ref 991122 | Chief Nnamdi Okafor",
            is_distress_or_scrap=False,
            property_images=[],
            doc_images=[],
            on_progress=lambda stage, _label, pct: stages.append((stage, pct)),
        )
        self.assertEqual([s for s, _ in stages], ["photos", "documents", "pricing"])
        self.assertEqual([p for _, p in stages], sorted(p for _, p in stages))

        async def collect_stream() -> list[dict]:
            demo_auth = app_main.login_seller(
                SellerLoginRequest(email=DEMO_SELLER_EMAIL, password=DEMO_SELLER_PASSWORD)
            )
            resp = await app_main.verify_and_publish_listing_stream(
                title="Streamed Verified Plot",
                description="Clean dry plot in Enugu North with Survey Plan.",
                pidgin_summary="",
                state="Enugu",
                lga="Enugu North",
                neighborhood="Independence Layout",
                deal_type=DealType.BUY_LAND,
                property_type="Residential Land",
                bedrooms=0,
                land_size_sqm=600,
                price_ngn=2500000,
                landlord_name=demo_auth.seller.full_name,
                landlord_phone=demo_auth.seller.phone,
                is_distress_or_scrap=False,
                amenities_json="[]",
                submitted_doc_types_json='["Registered Survey Plan"]',
                document_text_or_notes="Demo Landlord | Survey Plan EN/2026/001",
                challenge_code="",
                bank_name="",
                bank_account_number="",
                bank_account_holder="",
                owner_id_number="",
                property_photos=[],
                document_photos=[],
                walkthrough_video=None,
                current_seller=demo_auth.seller,
            )
            chunks: list[str] = []
            async for part in resp.body_iterator:
                chunks.append(part.decode("utf-8") if isinstance(part, bytes) else str(part))
            return [json.loads(line) for line in "".join(chunks).splitlines() if line.strip()]

        with patch.object(app_main, "store", self.store):
            events = asyncio.run(collect_stream())
        event_stages = [e["stage"] for e in events]
        self.assertIn("blacklist", event_stages)
        self.assertIn("video", event_stages)
        self.assertIn("photos", event_stages)
        self.assertIn("documents", event_stages)
        self.assertIn("pricing", event_stages)
        self.assertEqual(event_stages[-1], "complete")
        self.assertEqual(events[-1]["percent"], 100)
        self.assertEqual(events[-1]["listing"]["lga"], "Enugu North")


if __name__ == "__main__":
    unittest.main()
