"""Localized Nigerian neighborhood benchmarks for Cross River, Lagos, and national hubs."""

from __future__ import annotations

import re
from typing import TypedDict


class AreaBenchmark(TypedDict):
    state: str
    lga: str
    neighborhood: str
    aliases: list[str]
    rent_selfcon_range: tuple[int, int]
    rent_2bed_range: tuple[int, int]
    buy_house_range: tuple[int, int]
    land_plot_range: tuple[int, int]
    typical_agent_legal_pct: float
    flood_risk: str
    flood_note: str
    valid_doc_types: list[str]


AREA_BENCHMARKS: list[AreaBenchmark] = [
    # --- CROSS RIVER STATE ---
    {
        "state": "Cross River",
        "lga": "Calabar South",
        "neighborhood": "Goldie / UNICAL Axis",
        "aliases": ["goldie", "unical", "calabar south", "malabor", "etta agbor", "ekpo abasi"],
        "rent_selfcon_range": (140_000, 320_000),
        "rent_2bed_range": (300_000, 650_000),
        "buy_house_range": (6_000_000, 22_000_000),
        "land_plot_range": (2_500_000, 8_000_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Moderate",
        "flood_note": "Check street-level drainage channels near Ekpo Abasi & Goldie gutters during peak June–Sept rains.",
        "valid_doc_types": ["C of O", "Deed of Assignment", "Registered Survey Plan", "PHED Utility Bill"],
    },
    {
        "state": "Cross River",
        "lga": "Calabar Municipal",
        "neighborhood": "Marian / State Housing",
        "aliases": ["marian", "state housing", "ndidem usang iso", "diamond hill", "calabar municipal"],
        "rent_selfcon_range": (220_000, 480_000),
        "rent_2bed_range": (450_000, 950_000),
        "buy_house_range": (15_000_000, 55_000_000),
        "land_plot_range": (6_000_000, 20_000_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Low",
        "flood_note": "Elevated terrain across State Housing & Marian; verify building setback from main drainage.",
        "valid_doc_types": ["C of O", "Deed of Assignment", "Registered Survey Plan", "Building Plan Approval"],
    },
    {
        "state": "Cross River",
        "lga": "Calabar Municipal",
        "neighborhood": "Ikot Ansa / Eight Miles",
        "aliases": ["ikot ansa", "eight miles", "8 miles", "ikot ishie", "kasuk"],
        "rent_selfcon_range": (130_000, 280_000),
        "rent_2bed_range": (280_000, 550_000),
        "buy_house_range": (5_500_000, 18_000_000),
        "land_plot_range": (1_200_000, 4_500_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Low",
        "flood_note": "Generally firm topography; verify proximity to highway expansion setbacks along Murtala Mohammed Hwy.",
        "valid_doc_types": ["Deed of Assignment", "Registered Survey Plan", "Family Excision Receipt", "C of O"],
    },
    {
        "state": "Cross River",
        "lga": "Akpabuyo",
        "neighborhood": "Akpabuyo / Ikot Nakanda",
        "aliases": ["akpabuyo", "ikot nakanda", "atimbo"],
        "rent_selfcon_range": (80_000, 180_000),
        "rent_2bed_range": (160_000, 350_000),
        "buy_house_range": (2_500_000, 9_000_000),
        "land_plot_range": (450_000, 1_800_000),
        "typical_agent_legal_pct": 0.15,
        "flood_risk": "Moderate",
        "flood_note": "Avoid swampy riverine creeks near Cross River estuary; confirm dry-season & wet-season boundary.",
        "valid_doc_types": ["Registered Survey Plan", "Family/Community Excision", "Deed of Assignment", "Purchase Receipt"],
    },
    {
        "state": "Cross River",
        "lga": "Odukpani",
        "neighborhood": "Odukpani / Tinapa Corridor",
        "aliases": ["odukpani", "tinapa", "adiabo", "creek town"],
        "rent_selfcon_range": (90_000, 200_000),
        "rent_2bed_range": (180_000, 380_000),
        "buy_house_range": (3_200_000, 11_000_000),
        "land_plot_range": (600_000, 2_200_000),
        "typical_agent_legal_pct": 0.15,
        "flood_risk": "Moderate",
        "flood_note": "Check elevation near Calabar River tributaries; verify Survey Plan is outside Cross River Govt acquisition.",
        "valid_doc_types": ["Registered Survey Plan", "Community Excision", "Deed of Assignment", "C of O"],
    },
    {
        "state": "Cross River",
        "lga": "Ikom",
        "neighborhood": "Ikom Town / Four Corners",
        "aliases": ["ikom", "four corners", "ogoja"],
        "rent_selfcon_range": (90_000, 220_000),
        "rent_2bed_range": (200_000, 420_000),
        "buy_house_range": (3_500_000, 12_000_000),
        "land_plot_range": (700_000, 2_500_000),
        "typical_agent_legal_pct": 0.15,
        "flood_risk": "Low",
        "flood_note": "Generally low flood risk except immediate Cross River bank settlements.",
        "valid_doc_types": ["Registered Survey Plan", "Deed of Assignment", "C of O", "Family Receipt"],
    },
    # --- LAGOS STATE ---
    {
        "state": "Lagos",
        "lga": "Ikorodu",
        "neighborhood": "Ikorodu / Agric-Owutu",
        "aliases": ["ikorodu", "agric", "owutu", "igbogbo", "ijede", "garage"],
        "rent_selfcon_range": (180_000, 380_000),
        "rent_2bed_range": (380_000, 800_000),
        "buy_house_range": (10_000_000, 35_000_000),
        "land_plot_range": (1_800_000, 7_500_000),
        "typical_agent_legal_pct": 0.25,
        "flood_risk": "Moderate",
        "flood_note": "Check lagoon-side & Owutu low-lying streets; confirm Lagos State Gazette / Excision status.",
        "valid_doc_types": ["Lagos Gazette / Excision", "Registered Survey Plan", "Deed of Assignment", "C of O"],
    },
    {
        "state": "Lagos",
        "lga": "Epe",
        "neighborhood": "Epe / Ketu-Epe Corridor",
        "aliases": ["epe", "ketu epe", "ilamija", "poka"],
        "rent_selfcon_range": (140_000, 300_000),
        "rent_2bed_range": (300_000, 600_000),
        "buy_house_range": (8_000_000, 25_000_000),
        "land_plot_range": (950_000, 4_500_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Low",
        "flood_note": "Mostly dry upland plots around Poka/Ketu-Epe; verify survey is free of Lagos agricultural/airport acquisition.",
        "valid_doc_types": ["Registered Survey Plan", "Freehold / Excision", "Deed of Assignment", "C of O"],
    },
    {
        "state": "Lagos",
        "lga": "Alimosho",
        "neighborhood": "Alimosho / Egbeda-Ayobo",
        "aliases": ["alimosho", "egbeda", "ayobo", "iyana ipaja", "ikotun", "abule egba"],
        "rent_selfcon_range": (250_000, 500_000),
        "rent_2bed_range": (550_000, 1_200_000),
        "buy_house_range": (18_000_000, 55_000_000),
        "land_plot_range": (6_500_000, 18_000_000),
        "typical_agent_legal_pct": 0.25,
        "flood_risk": "Moderate",
        "flood_note": "Verify street drainage around canal corridors; insist on Governor's Consent or valid Deed + Survey.",
        "valid_doc_types": ["C of O", "Governor's Consent", "Registered Survey Plan", "Deed of Assignment"],
    },
    {
        "state": "Lagos",
        "lga": "Lagos Mainland",
        "neighborhood": "Yaba / Surulere",
        "aliases": ["yaba", "surulere", "akoka", "unilag", "shomolu", "ojuelegba"],
        "rent_selfcon_range": (450_000, 950_000),
        "rent_2bed_range": (1_200_000, 2_800_000),
        "buy_house_range": (45_000_000, 130_000_000),
        "land_plot_range": (35_000_000, 90_000_000),
        "typical_agent_legal_pct": 0.25,
        "flood_risk": "Moderate",
        "flood_note": "Older drainage streets around Surulere/Yaba can retain water; verify landlord utility bill & NIN match.",
        "valid_doc_types": ["C of O", "Governor's Consent", "Registered Conveyance", "LASRERA / Utility Bill"],
    },
    {
        "state": "Lagos",
        "lga": "Eti-Osa",
        "neighborhood": "Ajah / Sangotedo",
        "aliases": ["ajah", "sangotedo", "lekki", "eti-osa", "badore"],
        "rent_selfcon_range": (550_000, 1_300_000),
        "rent_2bed_range": (1_500_000, 3_800_000),
        "buy_house_range": (45_000_000, 140_000_000),
        "land_plot_range": (18_000_000, 55_000_000),
        "typical_agent_legal_pct": 0.25,
        "flood_risk": "High",
        "flood_note": "High water-table zone; verify sand-filling level, drainage outfall, and Governor's Consent / Gazette.",
        "valid_doc_types": ["Governor's Consent", "C of O", "Excision / Gazette", "Registered Survey Plan"],
    },
    # --- NATIONAL EXTENSIBILITY EXAMPLES ---
    {
        "state": "FCT Abuja",
        "lga": "AMAC / Bwari",
        "neighborhood": "Lugbe / Kubwa",
        "aliases": ["abuja", "lugbe", "kubwa", "fct", "nyanya"],
        "rent_selfcon_range": (250_000, 550_000),
        "rent_2bed_range": (650_000, 1_500_000),
        "buy_house_range": (16_000_000, 55_000_000),
        "land_plot_range": (4_500_000, 16_000_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Low",
        "flood_note": "Verify FCDA / AGIS allocation authenticity before payment.",
        "valid_doc_types": ["FCDA R of O / C of O", "AGIS Recertification", "Deed of Assignment"],
    },
    {
        "state": "Rivers",
        "lga": "Obio-Akpor",
        "neighborhood": "Rumuokoro / Choba",
        "aliases": ["port harcourt", "rivers", "choba", "rumuokoro", "uniport"],
        "rent_selfcon_range": (180_000, 400_000),
        "rent_2bed_range": (450_000, 1_000_000),
        "buy_house_range": (12_000_000, 40_000_000),
        "land_plot_range": (3_500_000, 12_000_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Moderate",
        "flood_note": "Check local street drainage and Rivers Ministry of Lands survey charting.",
        "valid_doc_types": ["C of O", "Deed of Conveyance", "Registered Survey Plan"],
    },
]


def find_benchmark(state: str = "", lga: str = "", neighborhood: str = "") -> AreaBenchmark:
    """Find closest matching Nigerian area benchmark, defaulting gracefully."""
    text = f"{state} {lga} {neighborhood}".lower().strip()
    best_match: AreaBenchmark | None = None
    best_score = 0

    for area in AREA_BENCHMARKS:
        score = 0
        if re.search(rf"\b{re.escape(area['state'].lower())}\b", text):
            score += 2
        if re.search(rf"\b{re.escape(area['lga'].lower())}\b", text):
            score += 3
        if area["neighborhood"].lower() in text:
            score += 4
        for alias in area["aliases"]:
            if re.search(rf"\b{re.escape(alias)}\b", text):
                score += 4
        if score > best_score:
            best_score = score
            best_match = area

    if best_match is not None:
        return best_match

    # Clean nationwide fallback for any Nigerian state outside the detailed hubs
    clean_state = state.strip() or "Nigeria"
    clean_lga = lga.strip() or f"{clean_state} Metro"
    clean_hood = neighborhood.strip() or clean_lga
    return {
        "state": clean_state,
        "lga": clean_lga,
        "neighborhood": clean_hood,
        "aliases": [],
        "rent_selfcon_range": (120_000, 350_000),
        "rent_2bed_range": (280_000, 750_000),
        "buy_house_range": (6_000_000, 28_000_000),
        "land_plot_range": (800_000, 6_000_000),
        "typical_agent_legal_pct": 0.20,
        "flood_risk": "Moderate",
        "flood_note": f"Verify street drainage and State Ministry of Lands Survey charting in {clean_state}.",
        "valid_doc_types": ["C of O", "Deed of Assignment", "Registered Survey Plan", "Utility Bill"],
    }


def get_price_range(area: AreaBenchmark, deal_type: str, bedrooms: int) -> tuple[int, int]:
    """Return (min_ngn, max_ngn) benchmark range for the given deal type."""
    if deal_type == "buy_land":
        return area["land_plot_range"]
    if deal_type == "buy_house":
        return area["buy_house_range"]
    if bedrooms <= 1:
        return area["rent_selfcon_range"]
    return area["rent_2bed_range"]
