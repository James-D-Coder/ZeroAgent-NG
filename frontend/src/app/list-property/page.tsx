"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  Mic,
  MicOff,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { analyzeDraft, formatNaira, verifyAndPublishListing } from "@/lib/api";
import type { DealType, DraftAnalysisResponse, Listing } from "@/lib/types";

interface DemoPreset {
  label: string;
  rawInput: string;
  landlordName: string;
  landlordPhone: string;
  docTypes: string[];
  docNotes: string;
  state: string;
  lga: string;
  neighborhood: string;
  dealType: DealType;
  price: number;
  isScrap: boolean;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    label: "Calabar Scrap / Rent-to-Fix (Pidgin)",
    rawInput:
      "I get 2 bedroom self con for Ikot Ansa Calabar, borehole dey, prepaid meter dey. Roof fascia and painting need small repair so I drop am to 180k per year urgent. No agent fee!",
    landlordName: "Mr. Effiong Asuquo",
    landlordPhone: "+234 803 551 2019",
    docTypes: ["NIN Slip", "PHED Utility Bill", "Deed of Assignment"],
    docNotes: "Owner: Effiong Asuquo | Address: Ikot Ansa, Calabar Municipal | Ref: CRS-PHED-5541",
    state: "Cross River",
    lga: "Calabar Municipal",
    neighborhood: "Ikot Ansa / Eight Miles",
    dealType: "rent_to_fix",
    price: 180000,
    isScrap: true,
  },
  {
    label: "Akpabuyo Verified Cheap Land",
    rawInput:
      "600sqm dry upland plot for Ikot Nakanda Akpabuyo, beacon pillars dey, Registered Survey Plan and community excision ready. Urgent cash sale 650k direct owner.",
    landlordName: "Madam Grace Ekpenyong",
    landlordPhone: "+234 805 112 9904",
    docTypes: ["Registered Survey Plan", "Family/Community Excision", "NIN Slip"],
    docNotes: "Owner: Grace Ekpenyong | Location: Ikot Nakanda, Akpabuyo | Ref: CRS/SUR/AKP/2024/118",
    state: "Cross River",
    lga: "Akpabuyo",
    neighborhood: "Akpabuyo / Ikot Nakanda",
    dealType: "buy_land",
    price: 650000,
    isScrap: true,
  },
  {
    label: "Fake Scam Listing Test (Demo Block)",
    rawInput:
      "Giveaway 3 bedroom duplex in Ajah Lekki 220k per year! Send 20k inspection fee before viewing. Cropped screenshot from jiji.",
    landlordName: "Agent Chinedu (Unverified)",
    landlordPhone: "+234 800 123 4567",
    docTypes: ["Unverified Screenshot"],
    docNotes: "Owner: Zenith Homes Ltd | Address: Victoria Island (mismatch with Ajah)",
    state: "Lagos",
    lga: "Eti-Osa",
    neighborhood: "Ajah / Sangotedo",
    dealType: "rent",
    price: 220000,
    isScrap: false,
  },
];

const DOC_OPTIONS = [
  "NIN Slip",
  "PHED / IKEDC Utility Bill",
  "Registered Survey Plan",
  "Deed of Assignment",
  "C of O",
  "Lagos Gazette / Excision",
  "Family/Community Excision",
];

export default function ListPropertyPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [samplesOpen, setSamplesOpen] = useState(false);

  const [rawInput, setRawInput] = useState("");
  const [listening, setListening] = useState(false);
  const [analyzingDraft, setAnalyzingDraft] = useState(false);
  const [draft, setDraft] = useState<DraftAnalysisResponse | null>(null);
  const [coachOpen, setCoachOpen] = useState(true);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pidginSummary, setPidginSummary] = useState("");
  const [state, setState] = useState("Cross River");
  const [lga, setLga] = useState("Calabar Municipal");
  const [neighborhood, setNeighborhood] = useState("Ikot Ansa / Eight Miles");
  const [dealType, setDealType] = useState<DealType>("rent_to_fix");
  const [propertyType, setPropertyType] = useState("Self-Contained / Mini-Flat");
  const [bedrooms, setBedrooms] = useState(1);
  const [priceNgn, setPriceNgn] = useState(180000);
  const [isScrap, setIsScrap] = useState(false);
  const [amenities, setAmenities] = useState<string[]>([]);

  const [landlordName, setLandlordName] = useState("");
  const [landlordPhone, setLandlordPhone] = useState("");
  const [selectedDocs, setSelectedDocs] = useState<string[]>(["NIN Slip", "PHED / IKEDC Utility Bill"]);
  const [docNotes, setDocNotes] = useState("");
  const [propertyPhotos, setPropertyPhotos] = useState<File[]>([]);
  const [docPhotos, setDocPhotos] = useState<File[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [published, setPublished] = useState<Listing | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const applyPreset = (preset: DemoPreset) => {
    setRawInput(preset.rawInput);
    setLandlordName(preset.landlordName);
    setLandlordPhone(preset.landlordPhone);
    setSelectedDocs(preset.docTypes);
    setDocNotes(preset.docNotes);
    setState(preset.state);
    setLga(preset.lga);
    setNeighborhood(preset.neighborhood);
    setDealType(preset.dealType);
    setPriceNgn(preset.price);
    setIsScrap(preset.isScrap);
    setPublished(null);
    setDraft(null);
    setErrorMsg("");
    setSamplesOpen(false);
    setStep(1);
  };

  const handleVoiceDictation = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg("Voice dictation works in Chrome/Edge. You can type Pidgin or English directly.");
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = "en-NG";
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript || "";
      setRawInput((prev) => (prev ? `${prev} ${text}` : text));
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.start();
  };

  const handleAnalyzeAndContinue = async () => {
    if (rawInput.trim().length < 5) {
      setErrorMsg("Enter or speak a short property description first.");
      return;
    }
    setAnalyzingDraft(true);
    setErrorMsg("");
    try {
      const res = await analyzeDraft({
        raw_input: rawInput,
        state: state || undefined,
        lga: lga || undefined,
        neighborhood: neighborhood || undefined,
      });
      setDraft(res);
      setTitle(res.suggested_title);
      setDescription(res.clean_description);
      setPidginSummary(res.pidgin_summary);
      setState(res.detected_state);
      setLga(res.detected_lga);
      setNeighborhood(res.detected_neighborhood);
      setDealType(res.detected_deal_type);
      setPropertyType(res.detected_property_type);
      setBedrooms(res.bedrooms);
      setPriceNgn(res.suggested_price_ngn);
      setIsScrap(res.is_distress_or_scrap);
      setAmenities(res.amenities);
      setStep(2);
    } catch {
      setErrorMsg("Could not reach backend AI draft analyzer.");
    } finally {
      setAnalyzingDraft(false);
    }
  };

  const toggleDoc = (doc: string) => {
    setSelectedDocs((prev) => (prev.includes(doc) ? prev.filter((d) => d !== doc) : [...prev, doc]));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !landlordName.trim() || !landlordPhone.trim()) {
      setErrorMsg("Please fill Title, Owner Name, and Direct Phone.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("description", description || rawInput);
      fd.append("pidgin_summary", pidginSummary);
      fd.append("state", state);
      fd.append("lga", lga);
      fd.append("neighborhood", neighborhood);
      fd.append("deal_type", dealType);
      fd.append("property_type", propertyType);
      fd.append("bedrooms", String(bedrooms));
      fd.append("price_ngn", String(priceNgn));
      fd.append("landlord_name", landlordName);
      fd.append("landlord_phone", landlordPhone);
      fd.append("is_distress_or_scrap", String(isScrap));
      fd.append("amenities_json", JSON.stringify(amenities));
      fd.append("submitted_doc_types_json", JSON.stringify(selectedDocs));
      fd.append("document_text_or_notes", docNotes);

      for (const file of propertyPhotos) fd.append("property_photos", file);
      for (const file of docPhotos) fd.append("document_photos", file);

      const created = await verifyAndPublishListing(fd);
      setPublished(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 space-y-6">
      {/* Clean Header + Collapsible Sample Selector */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">List a Property</h1>
          <p className="text-sm text-slate-500">
            Zero agent fees. Publish directly after AI ownership &amp; price verification.
          </p>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSamplesOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <span>Load sample</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                samplesOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {samplesOpen && (
            <div className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white shadow-lg p-1.5 z-20 space-y-0.5">
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Clean 3-Step Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: "1. Describe" },
          { num: 2, label: "2. Details & Price" },
          { num: 3, label: "3. Proof & Publish" },
        ].map((item) => {
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num as 1 | 2 | 3)}
              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                active
                  ? "border-[#0b4f3a] bg-white text-[#0b4f3a] shadow-sm"
                  : completed
                  ? "border-emerald-200 bg-emerald-50/50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-400"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Step 1: Voice or Text */}
      {step === 1 && (
        <section className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Describe the house or land
              </h2>
              <p className="text-xs text-slate-500">
                Type or speak in English or Nigerian Pidgin—AI extracts structure automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={handleVoiceDictation}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
                listening
                  ? "bg-red-50 border-red-200 text-red-700 animate-pulse"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {listening ? "Listening..." : "Voice"}
            </button>
          </div>

          <textarea
            rows={4}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="e.g. '2 bedroom flat in Ikot Ansa Calabar, borehole dey, prepaid meter dey, 320k per year urgent. No agent fee.'"
            className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:outline-none focus:border-[#0b4f3a]"
          />

          {errorMsg && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Fill manually instead
            </button>
            <button
              type="button"
              onClick={handleAnalyzeAndContinue}
              disabled={analyzingDraft}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#083d2d] disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              <span>{analyzingDraft ? "Analyzing..." : "Continue"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Step 2: Structured Details & Price Coach */}
      {step === 2 && (
        <section className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
          {draft && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <button
                type="button"
                onClick={() => setCoachOpen((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <span>
                  AI Pricing Insight · Saves buyer {formatNaira(draft.agent_fee_saved_ngn)} in agent fees
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    coachOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div className="accordion-panel" data-open={coachOpen}>
                <div className="accordion-inner">
                  <div className="px-4 pb-3 pt-1 border-t border-slate-200/70 text-xs text-slate-600 space-y-1">
                    <p>{draft.vacancy_coaching_message}</p>
                    {draft.repair_estimate.estimated_cost_ngn > 0 && (
                      <p className="font-medium text-slate-800">
                        Estimated repairs: ~{formatNaira(draft.repair_estimate.estimated_cost_ngn)} (
                        {draft.repair_estimate.recommended_rent_offset_months}-month Rent-to-Fix offset)
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Listing Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">State</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="Cross River">Cross River</option>
                <option value="Lagos">Lagos</option>
                <option value="FCT Abuja">FCT Abuja</option>
                <option value="Rivers">Rivers</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">LGA</label>
              <input
                type="text"
                value={lga}
                onChange={(e) => setLga(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Neighborhood</label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Deal Type</label>
              <select
                value={dealType}
                onChange={(e) => setDealType(e.target.value as DealType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="rent">Rent</option>
                <option value="rent_to_fix">Rent-to-Fix (Fixer-Upper)</option>
                <option value="buy_land">Buy Land</option>
                <option value="buy_house">Buy House</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Direct Price (₦)</label>
              <input
                type="number"
                min={10000}
                value={priceNgn}
                onChange={(e) => setPriceNgn(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bedrooms (0 for land)</label>
              <input
                type="number"
                min={0}
                value={bedrooms}
                onChange={(e) => setBedrooms(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={isScrap}
              onChange={(e) => setIsScrap(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Disclosed distress sale or fixer-upper condition</span>
          </label>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#083d2d] text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              <span>Next: Ownership Proof</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Ownership Proof & Audit */}
      {step === 3 && (
        <form
          onSubmit={handlePublish}
          className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-5 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Owner / Landlord Name *
              </label>
              <input
                type="text"
                required
                value={landlordName}
                onChange={(e) => setLandlordName(e.target.value)}
                placeholder="Must match ID / document"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Direct Phone / WhatsApp *
              </label>
              <input
                type="text"
                required
                value={landlordPhone}
                onChange={(e) => setLandlordPhone(e.target.value)}
                placeholder="+234 803 ..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-600">
              Select Available Verification Documents
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DOC_OPTIONS.map((doc) => {
                const active = selectedDocs.includes(doc);
                return (
                  <button
                    key={doc}
                    type="button"
                    onClick={() => toggleDoc(doc)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-full border transition cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {doc}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="Optional reference details (e.g. Owner name, Survey Plan number)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center cursor-pointer hover:border-[#0b4f3a] transition">
              <Camera className="w-5 h-5 text-slate-500 mb-1" />
              <span className="text-xs font-semibold text-slate-800">
                Property Photos ({propertyPhotos.length})
              </span>
              <span className="text-[11px] text-slate-500">Checked for condition &amp; watermarks</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setPropertyPhotos(Array.from(e.target.files || []))}
              />
            </label>

            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center cursor-pointer hover:border-[#0b4f3a] transition">
              <Upload className="w-5 h-5 text-slate-500 mb-1" />
              <span className="text-xs font-semibold text-slate-800">
                ID / Title Scan ({docPhotos.length})
              </span>
              <span className="text-[11px] text-slate-500">OCR verifies owner &amp; location match</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setDocPhotos(Array.from(e.target.files || []))}
              />
            </label>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0b4f3a] hover:bg-[#083d2d] disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              {submitting ? "Auditing..." : "Verify & Publish"}
            </button>
          </div>
        </form>
      )}

      {/* Audit Result */}
      {published && (
        <section
          className={`animate-fade-up rounded-2xl border p-5 space-y-3 ${
            published.verification.tier === "High Scam Risk — Quarantined"
              ? "bg-red-50 border-red-200"
              : "bg-white border-emerald-200"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {published.verification.tier === "High Scam Risk — Quarantined" ? (
                <ShieldAlert className="w-5 h-5 text-red-700" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#0b4f3a]" />
              )}
              <h3 className="text-sm font-bold text-slate-900">
                {published.verification.tier === "High Scam Risk — Quarantined"
                  ? "Blocked & Quarantined by ZeroAgent AI"
                  : "Verified & Published"}
              </h3>
            </div>
            <TrustBadge
              tier={published.verification.tier}
              score={published.verification.trust_score}
            />
          </div>

          <p className="text-xs text-slate-600">{published.verification.next_verification_step}</p>

          <div className="space-y-1.5">
            {published.verification.flags.map((f, i) => (
              <div
                key={i}
                className="text-xs bg-slate-50 rounded-lg px-3 py-2 border border-slate-200 text-slate-700"
              >
                <strong className="text-slate-900">{f.title}:</strong> {f.detail}
              </div>
            ))}
          </div>

          <div className="pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-4 py-2 text-xs font-semibold hover:bg-slate-800"
            >
              View in Marketplace →
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
