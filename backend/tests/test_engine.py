import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from app.data.nigeria_benchmarks import find_benchmark
from app.models import AgreementRequest, DealType, DraftAnalysisRequest, VerificationTier
from app.services.ai_engine import VeriShelterAI
from app.storage import ListingStore, compute_photo_hashes


def make_test_png(color=(30, 120, 80), size=(240, 240)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


class TestVeriShelterBackend(unittest.TestCase):
    def setUp(self) -> None:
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


if __name__ == "__main__":
    unittest.main()
