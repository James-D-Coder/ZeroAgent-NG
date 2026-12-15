import unittest
from pathlib import Path
import tempfile

from app.models import AgreementRequest, DealType, DraftAnalysisRequest, VerificationTier
from app.services.ai_engine import VeriShelterAI
from app.storage import ListingStore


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

    def test_seed_listings_present(self) -> None:
        all_items = self.store.list_all(include_quarantined=True)
        active_items = self.store.list_all(include_quarantined=False)
        self.assertEqual(len(all_items), 6)
        self.assertEqual(len(active_items), 5)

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

    def test_scam_quarantine_on_mismatch_and_upfront_fee(self) -> None:
        report = self.ai.verify_listing(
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
        self.assertLess(report.trust_score, 45)

    def test_smart_search_and_agreement(self) -> None:
        items = self.store.list_all(include_quarantined=False)
        _, _, _, results = self.ai.smart_search("cheap land akpabuyo under 1m", items)
        self.assertTrue(any("akpabuyo" in x.lga.lower() for x in results))
        agr = self.ai.generate_agreement(
            items[0],
            AgreementRequest(listing_id=items[0].id, buyer_or_tenant_name="Iniobong Ekpo"),
        )
        self.assertIn("Iniobong Ekpo", agr.english_agreement)
        self.assertGreaterEqual(len(agr.due_diligence_checklist), 4)


if __name__ == "__main__":
    unittest.main()
