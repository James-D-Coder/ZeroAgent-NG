"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { analyzeDraft, formatNaira, verifyAndPublishListing } from "@/lib/api";
import type { DealType, DraftAnalysisResponse, Listing } from "@/lib/types";

interface DemoPreset {
  label: string;
  badge: string;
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
    label: "Preset A: Calabar Scrap / Rent-to-Fix",
    badge: "Pidgin + Distress",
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
    label: "Preset B: Cheap Verified Land (Akpabuyo)",
    badge: "Distress Land",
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
    label: "Preset C: Fake Scam Listing Test",
    badge: "Watch AI Block It",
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
  const [rawInput, setRawInput] = useState("");
  const [listening, setListening] = useState(false);
  const [analyzingDraft, setAnalyzingDraft] = useState(false);
  const [draft, setDraft] = useState<DraftAnalysisResponse | null>(null);

  // Editable structured fields (auto-filled by AI or presets)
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

  const handleAnalyzeDraft = async () => {
    if (rawInput.trim().length < 5) {
      setErrorMsg("Enter or speak a short description first (or click a Demo Preset above).");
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
    } catch {
      setErrorMsg("Could not reach backend AI draft analyzer. Make sure FastAPI is running on port 8000.");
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
      setErrorMsg("Please run Step 1 AI Structure (or fill Title) plus Landlord Name & Phone.");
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

      for (const file of propertyPhotos) {
        fd.append("property_photos", file);
      }
      for (const file of docPhotos) {
        fd.append("document_photos", file);
      }

      const created = await verifyAndPublishListing(fd);
      setPublished(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Verification publish failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          <Sparkles className="w-3.5 h-3.5" />
          Zero-Barrier Landlord &amp; Scout Onboarding
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Snap, Speak Pidgin &amp; Publish Direct (0% Agent Fee)
        </h1>
        <p className="text-sm text-slate-600">
          Landlords don&apos;t need long forms. Speak or type in Pidgin/English, upload house photos &amp;
          title/utility proof, and our AI audits authenticity, coaches fair pricing, and publishes instantly.
        </p>
      </div>

      {/* Stage Demo Presets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          One-Click Competition Demo Scenarios
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {DEMO_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-left rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 p-3 transition cursor-pointer"
            >
              <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 mb-1">
                {preset.badge}
              </span>
              <div className="text-xs font-bold text-slate-900">{preset.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Step 1: Pidgin / Voice Input */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Step 1: Describe Your House or Land (English or Nigerian Pidgin)
          </h2>
          <button
            type="button"
            onClick={handleVoiceDictation}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
              listening
                ? "bg-red-50 border-red-300 text-red-700 animate-pulse"
                : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {listening ? "Listening..." : "Speak Pidgin / English"}
          </button>
        </div>

        <textarea
          rows={3}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder="Example: 'I get 2 bedroom flat for Ikot Ansa Calabar, borehole dey, light dey, 320k per year urgent. No agent fee!'"
          className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />

        <button
          type="button"
          onClick={handleAnalyzeDraft}
          disabled={analyzingDraft}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {analyzingDraft ? "Analyzing with AI..." : "1. AI Structure & Fair-Price Coach"}
        </button>

        {draft && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-900">
                AI Vacancy &amp; Pricing Coach ({draft.ai_mode === "gemini" ? "Gemini" : "Smart Engine"})
              </span>
              <span className="rounded-full bg-emerald-800 text-white px-2.5 py-0.5 font-bold">
                Saves Tenant/Buyer {formatNaira(draft.agent_fee_saved_ngn)} Agent Fee
              </span>
            </div>
            <p>{draft.vacancy_coaching_message}</p>
            {draft.repair_estimate.estimated_cost_ngn > 0 && (
              <p className="font-semibold text-amber-900 bg-amber-100/70 rounded-lg px-2.5 py-1.5 border border-amber-200">
                Scrap / Rent-to-Fix Estimate: ~{formatNaira(draft.repair_estimate.estimated_cost_ngn)} (
                {draft.repair_estimate.recommended_rent_offset_months} months rent offset recommended)
              </p>
            )}
          </div>
        )}
      </section>

      {/* Step 2: Structured Details + Document & Photo Verification */}
      <form onSubmit={handlePublish} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
        <h2 className="text-base font-bold text-slate-900">
          Step 2: Upload Photos, Owner Documents &amp; Run AI Trust Audit
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Listing Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-filled by Step 1 AI or enter title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Cross River">Cross River</option>
              <option value="Lagos">Lagos</option>
              <option value="FCT Abuja">FCT Abuja</option>
              <option value="Rivers">Rivers</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">LGA *</label>
            <input
              type="text"
              required
              value={lga}
              onChange={(e) => setLga(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Neighborhood / Axis *</label>
            <input
              type="text"
              required
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Type *</label>
            <select
              value={dealType}
              onChange={(e) => setDealType(e.target.value as DealType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="rent">Zero-Agent Rent</option>
              <option value="rent_to_fix">Scrap / Rent-to-Fix</option>
              <option value="buy_land">Direct Land Sale</option>
              <option value="buy_house">Direct House Sale</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Direct Price (₦) *</label>
            <input
              type="number"
              required
              min={10000}
              value={priceNgn}
              onChange={(e) => setPriceNgn(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bedrooms (0 for land)</label>
            <input
              type="number"
              min={0}
              value={bedrooms}
              onChange={(e) => setBedrooms(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Landlord / Owner Name *</label>
            <input
              type="text"
              required
              value={landlordName}
              onChange={(e) => setLandlordName(e.target.value)}
              placeholder="Must match ID / Title Document"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Direct Phone / WhatsApp *</label>
            <input
              type="text"
              required
              value={landlordPhone}
              onChange={(e) => setLandlordPhone(e.target.value)}
              placeholder="+234 803 ..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isScrap}
            onChange={(e) => setIsScrap(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Disclosed Distress / Scrap / Fixer-Upper Deal (Lower price due to repairs or urgent sale)</span>
        </label>

        {/* Document Verification Inputs */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-emerald-700" />
            Submitted Title &amp; Identity Proof
          </div>
          <div className="flex flex-wrap gap-2">
            {DOC_OPTIONS.map((doc) => {
              const active = selectedDocs.includes(doc);
              return (
                <button
                  key={doc}
                  type="button"
                  onClick={() => toggleDoc(doc)}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition cursor-pointer ${
                    active
                      ? "bg-emerald-800 text-white border-emerald-800"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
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
            placeholder="Optional Document OCR / Reference Text (e.g. Owner: Effiong Asuquo | Survey: CRS/SUR/2024/11)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-3 text-center cursor-pointer hover:border-emerald-500">
              <Camera className="w-5 h-5 text-emerald-700 mb-1" />
              <span className="text-xs font-semibold text-slate-800">
                Upload Property Photos ({propertyPhotos.length} selected)
              </span>
              <span className="text-[11px] text-slate-500">AI checks watermarks, walls &amp; condition</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setPropertyPhotos(Array.from(e.target.files || []))}
              />
            </label>

            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-3 text-center cursor-pointer hover:border-emerald-500">
              <Upload className="w-5 h-5 text-emerald-700 mb-1" />
              <span className="text-xs font-semibold text-slate-800">
                Upload ID / Survey / Utility Bill ({docPhotos.length} selected)
              </span>
              <span className="text-[11px] text-slate-500">Gemini OCR extracts owner name &amp; ref</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setDocPhotos(Array.from(e.target.files || []))}
              />
            </label>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white px-6 py-3 text-sm font-bold shadow transition cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          {submitting ? "Running AI Verification Audit..." : "2. Run AI Trust Audit & Publish"}
        </button>
      </form>

      {/* Live Audit Result Card */}
      {published && (
        <section
          className={`rounded-2xl border p-5 space-y-3 ${
            published.verification.tier === "High Scam Risk — Quarantined"
              ? "bg-red-50 border-red-300"
              : "bg-emerald-50 border-emerald-300"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {published.verification.tier === "High Scam Risk — Quarantined" ? (
                <ShieldAlert className="w-6 h-6 text-red-600" />
              ) : (
                <CheckCircle2 className="w-6 h-6 text-emerald-700" />
              )}
              <h3 className="text-base font-extrabold text-slate-900">
                {published.verification.tier === "High Scam Risk — Quarantined"
                  ? "Blocked & Quarantined by ZeroAgent AI Shield!"
                  : "Property Verified & Published to Marketplace!"}
              </h3>
            </div>
            <TrustBadge
              tier={published.verification.tier}
              score={published.verification.trust_score}
            />
          </div>

          <p className="text-xs text-slate-700">{published.verification.next_verification_step}</p>

          <div className="space-y-1.5">
            {published.verification.flags.map((f, i) => (
              <div
                key={i}
                className="text-xs bg-white/90 rounded-lg px-3 py-2 border border-slate-200"
              >
                <strong
                  className={
                    f.severity === "red"
                      ? "text-red-700"
                      : f.severity === "yellow"
                      ? "text-amber-700"
                      : "text-emerald-800"
                  }
                >
                  [{f.severity.toUpperCase()}] {f.title}:
                </strong>{" "}
                {f.detail}
              </div>
            ))}
          </div>

          <div className="pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-4 py-2 text-xs font-bold hover:bg-slate-800"
            >
              View in Live Marketplace →
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
