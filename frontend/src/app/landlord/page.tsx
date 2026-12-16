"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import {
  analyzeDraft,
  assetUrl,
  deleteListing,
  fetchListings,
  formatNaira,
  reverifyListing,
  updateListingStatus,
  verifyAndPublishListing,
} from "@/lib/api";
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
    label: "Enugu Direct 2-Bed Flat (Dynamic State Demo)",
    rawInput:
      "Clean 2 bedroom flat in Independence Layout Enugu, fenced compound, borehole water, 420k per year direct owner.",
    landlordName: "Mrs. Chidinma Okafor",
    landlordPhone: "+234 806 882 1044",
    docTypes: ["NIN Slip", "C of O", "Utility Bill"],
    docNotes: "Owner: Chidinma Okafor | Address: Independence Layout, Enugu | Ref: ENU-COFO-771",
    state: "Enugu",
    lga: "Enugu North",
    neighborhood: "Independence Layout",
    dealType: "rent",
    price: 420000,
    isScrap: false,
  },
  {
    label: "Fake Scam Listing Test (Policy Hold Demo)",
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

const NIGERIA_STATE_SUGGESTIONS = [
  "Cross River",
  "Lagos",
  "FCT Abuja",
  "Rivers",
  "Enugu",
  "Ogun",
  "Oyo",
  "Akwa Ibom",
  "Anambra",
  "Delta",
  "Edo",
  "Imo",
  "Kaduna",
  "Kano",
  "Abia",
  "Plateau",
];

export default function LandlordPortalPage() {
  const [portalTab, setPortalTab] = useState<"manage" | "upload">("upload");

  // Manage Listings state
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [loadingManage, setLoadingManage] = useState(true);
  const [ownerFilter, setOwnerFilter] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [manageNotice, setManageNotice] = useState("");
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Fix & Re-Verify drawer state
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [fixPrice, setFixPrice] = useState<number>(0);
  const [fixDocNotes, setFixDocNotes] = useState("");
  const [fixPropPhotos, setFixPropPhotos] = useState<File[]>([]);
  const [fixDocPhotos, setFixDocPhotos] = useState<File[]>([]);
  const [fixVideo, setFixVideo] = useState<File | null>(null);
  const [fixVideoStatus, setFixVideoStatus] = useState("");
  const [reverifyBusy, setReverifyBusy] = useState(false);

  // Upload 3-Step Wizard state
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
  const [walkthroughVideo, setWalkthroughVideo] = useState<File | null>(null);
  const [videoStatus, setVideoStatus] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [published, setPublished] = useState<Listing | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetchListings({
      include_quarantined: true,
      include_unavailable: true,
      include_landlord_only: true,
    })
      .then(({ listings }) => {
        if (active) setMyListings(listings);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingManage(false);
      });
    return () => {
      active = false;
    };
  }, [refreshNonce]);

  const handleToggleAvailability = async (item: Listing) => {
    const nextStatus = item.status === "rented_or_sold" ? "available" : "rented_or_sold";
    setBusyId(item.id);
    setManageNotice("");
    try {
      const updated = await updateListingStatus(item.id, nextStatus);
      setMyListings((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      setManageNotice(
        nextStatus === "rented_or_sold"
          ? `"${item.title}" hidden from buyers (marked Rented/Sold).`
          : `"${item.title}" is now available again.`
      );
    } catch {
      setManageNotice("Could not update property availability.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: Listing) => {
    setBusyId(item.id);
    setManageNotice("");
    try {
      await deleteListing(item.id);
      setMyListings((prev) => prev.filter((x) => x.id !== item.id));
      setConfirmDeleteId(null);
      setManageNotice(`Deleted "${item.title}" permanently.`);
    } catch {
      setManageNotice("Could not delete property.");
    } finally {
      setBusyId(null);
    }
  };

  const openFixDrawer = (item: Listing) => {
    setFixingId(item.id);
    setFixPrice(item.price_ngn);
    setFixDocNotes(item.verification.document_audit.notes || "");
    setFixPropPhotos([]);
    setFixDocPhotos([]);
    setFixVideo(null);
    setFixVideoStatus("");
  };

  const validateWalkthroughVideo = (
    file: File | undefined,
    onValid: (f: File, msg: string) => void,
    onReject: (msg: string) => void
  ) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      onReject("Video exceeds 25 MB limit. Trim or compress it before uploading.");
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const vid = document.createElement("video");
    vid.preload = "metadata";
    vid.onloadedmetadata = () => {
      const dur = vid.duration;
      URL.revokeObjectURL(objUrl);
      if (Number.isFinite(dur) && dur < 10) {
        onReject(`Video is only ${dur.toFixed(1)}s — must be at least 10 seconds.`);
      } else {
        onValid(file, `✓ ${dur.toFixed(1)}s walkthrough video ready (+Trust Score boost)`);
      }
    };
    vid.onerror = () => {
      URL.revokeObjectURL(objUrl);
      onReject("Could not read video duration. Please use MP4 or WebM (≥10s).");
    };
    vid.src = objUrl;
  };

  const handleReverifySubmit = async (item: Listing) => {
    setReverifyBusy(true);
    setManageNotice("");
    try {
      const fd = new FormData();
      fd.append("price_ngn", String(fixPrice || item.price_ngn));
      fd.append("document_text_or_notes", fixDocNotes);
      for (const f of fixPropPhotos) fd.append("property_photos", f);
      for (const f of fixDocPhotos) fd.append("document_photos", f);
      if (fixVideo) fd.append("walkthrough_video", fixVideo);

      const updated = await reverifyListing(item.id, fd);
      setMyListings((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      if (updated.visibility === "public") {
        setFixingId(null);
        setManageNotice(`"${updated.title}" passed AI verification and is now LIVE to buyers!`);
      } else {
        setManageNotice(
          `"${updated.title}" still has policy items to fix before going public—review the updated reasons below.`
        );
      }
    } catch (err) {
      setManageNotice(err instanceof Error ? err.message : "Re-verification failed");
    } finally {
      setReverifyBusy(false);
    }
  };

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
      if (walkthroughVideo) fd.append("walkthrough_video", walkthroughVideo);

      const created = await verifyAndPublishListing(fd);
      setPublished(created);
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const visibleManaged = myListings.filter((item) => {
    if (!ownerFilter.trim()) return true;
    const q = ownerFilter.toLowerCase();
    return (
      item.landlord_name.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.neighborhood.toLowerCase().includes(q) ||
      item.state.toLowerCase().includes(q)
    );
  });

  const policyHoldCount = myListings.filter((x) => x.visibility === "landlord_only").length;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Landlord Portal</h1>
          <p className="text-sm text-slate-500">
            Instant AI verification upon upload. Listings failing checks stay private here until resolved.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPortalTab("upload")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
              portalTab === "upload"
                ? "bg-[#0b4f3a] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Upload Property
          </button>
          <button
            type="button"
            onClick={() => setPortalTab("manage")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
              portalTab === "manage"
                ? "bg-[#0b4f3a] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>Manage Properties ({myListings.length})</span>
            {policyHoldCount > 0 && (
              <span className="rounded-full bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[10px] font-bold">
                {policyHoldCount} hold
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: MANAGE / FIX & RE-VERIFY / DELETE */}
      {portalTab === "manage" && (
        <section className="animate-fade-up space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              placeholder="Filter by owner, state, title, or area..."
              className="sm:w-80 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#0b4f3a]"
            />
            <span className="text-xs text-slate-500">
              Only <strong>Public · Available</strong> properties are visible on the Buyer Marketplace.
            </span>
          </div>

          {manageNotice && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800">
              {manageNotice}
            </div>
          )}

          {loadingManage ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : visibleManaged.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">No properties match that filter.</p>
              <button
                type="button"
                onClick={() => setPortalTab("upload")}
                className="rounded-lg bg-[#0b4f3a] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Upload a Property
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleManaged.map((item) => {
                const isUnavailable = item.status === "rented_or_sold";
                const isPrivateHold = item.visibility === "landlord_only";
                const violations = item.verification.policy_violations || [];
                const isFixing = fixingId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white p-4 space-y-3 ${
                      isPrivateHold ? "border-amber-300" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <img
                          src={assetUrl(item.image_urls[0] || "")}
                          alt={item.title}
                          className="w-20 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <TrustBadge
                              tier={item.verification.tier}
                              score={item.verification.trust_score}
                            />
                            {isPrivateHold ? (
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-900 border-amber-200">
                                Hidden from Buyers · Action Required
                              </span>
                            ) : (
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                  isUnavailable
                                    ? "bg-slate-100 text-slate-600 border-slate-200"
                                    : "bg-emerald-50 text-emerald-800 border-emerald-200"
                                }`}
                              >
                                {isUnavailable ? "Hidden (Rented / Sold)" : "Public · Live to Buyers"}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-500">
                            {formatNaira(item.price_ngn)}{" "}
                            {item.price_unit === "per_year" ? "/ yr" : "outright"} · {item.state} · Owner:{" "}
                            <span className="font-medium text-slate-700">{item.landlord_name}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isPrivateHold ? (
                          <button
                            type="button"
                            onClick={() => (isFixing ? setFixingId(null) : openFixDrawer(item))}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b4f3a] hover:bg-[#083d2d] text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {isFixing ? "Close Fix Panel" : "Fix & Re-Verify"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleToggleAvailability(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
                          >
                            {isUnavailable ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Relist Available
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Mark Rented / Sold
                              </>
                            )}
                          </button>
                        )}

                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDelete(item)}
                              className="rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 hover:bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Exact AI Failure Reasons & Policy Codes */}
                    {isPrivateHold && violations.length > 0 && (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2 text-xs">
                        <div className="font-bold text-amber-950">
                          Why this listing is held privately (ZeroAgent Verification Policy):
                        </div>
                        {violations.map((v, idx) => (
                          <div
                            key={`${v.code}-${idx}`}
                            className="bg-white rounded-lg border border-amber-200/80 p-2.5 space-y-0.5 text-slate-700"
                          >
                            <div>
                              <span className="font-mono font-bold text-red-700">[{v.code}]</span>{" "}
                              <strong className="text-slate-900">{v.title}:</strong> {v.detail}
                            </div>
                            <div className="text-[#0b4f3a] font-medium">
                              Required fix: {v.action_required}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Fix & Re-Verify Form */}
                    {isFixing && (
                      <div className="animate-fade-up rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                        <div className="font-bold text-slate-900">
                          Update Proof &amp; Re-Run Instant AI Verification
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Asking Price (₦)
                            </label>
                            <input
                              type="number"
                              value={fixPrice}
                              onChange={(e) => setFixPrice(Number(e.target.value))}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Document Reference / Owner Notes
                            </label>
                            <input
                              type="text"
                              value={fixDocNotes}
                              onChange={(e) => setFixDocNotes(e.target.value)}
                              placeholder="Owner: Full Name | Ref: Survey / Meter ID"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-2.5 cursor-pointer hover:border-[#0b4f3a]">
                            <Camera className="w-4 h-4 text-slate-500" />
                            <span>
                              New Property Photos ({fixPropPhotos.length} selected)
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => setFixPropPhotos(Array.from(e.target.files || []))}
                            />
                          </label>
                          <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-2.5 cursor-pointer hover:border-[#0b4f3a]">
                            <Upload className="w-4 h-4 text-slate-500" />
                            <span>
                              Ownership / ID Scan ({fixDocPhotos.length} selected)
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => setFixDocPhotos(Array.from(e.target.files || []))}
                            />
                          </label>
                        </div>
                        <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 cursor-pointer hover:border-[#0b4f3a]">
                          <span className="inline-flex items-center gap-2">
                            <Video className="w-4 h-4 text-slate-500" />
                            <span>{fixVideoStatus || "Add ≥10s Walkthrough Video (Optional, ≤25MB)"}</span>
                          </span>
                          <input
                            type="file"
                            accept="video/*"
                            className="hidden"
                            onChange={(e) =>
                              validateWalkthroughVideo(
                                e.target.files?.[0],
                                (f, msg) => {
                                  setFixVideo(f);
                                  setFixVideoStatus(msg);
                                },
                                (err) => {
                                  setFixVideo(null);
                                  setFixVideoStatus(err);
                                }
                              )
                            }
                          />
                        </label>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={reverifyBusy}
                            onClick={() => handleReverifySubmit(item)}
                            className="rounded-lg bg-[#0b4f3a] hover:bg-[#083d2d] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {reverifyBusy ? "Re-Verifying..." : "Submit & Re-Verify Now"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: 3-STEP UPLOAD WIZARD */}
      {portalTab === "upload" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Complete the 3 steps below. New Nigerian states added here automatically unlock in Buyer Search.
            </span>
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
                <div className="absolute right-0 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white shadow-lg p-1.5 z-20 space-y-0.5">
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
                placeholder="e.g. '2 bedroom flat in Independence Layout Enugu, borehole dey, 420k per year urgent. No agent fee.'"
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
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    State (Type or choose any Nigerian state) *
                  </label>
                  <input
                    type="text"
                    list="ng-states-list"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Cross River, Lagos, Enugu..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                  />
                  <datalist id="ng-states-list">
                    {NIGERIA_STATE_SUGGESTIONS.map((st) => (
                      <option key={st} value={st} />
                    ))}
                  </datalist>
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
                  Claimed Verification Documents (Upload a real scan or reference ID below)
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
                  <span className="text-[11px] text-slate-500">
                    AI blocks non-property &amp; watermarked photos
                  </span>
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

              <label className="flex flex-col sm:flex-row items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-3 cursor-pointer hover:border-[#0b4f3a] transition">
                <div className="flex items-center gap-2.5">
                  <Video className="w-5 h-5 text-[#0b4f3a] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      Property Walkthrough Video (Recommended · ≥10s, max 25 MB)
                    </div>
                    <div
                      className={`text-[11px] ${
                        videoStatus.startsWith("✓")
                          ? "text-[#047857] font-semibold"
                          : videoStatus
                          ? "text-red-600 font-semibold"
                          : "text-slate-500"
                      }`}
                    >
                      {videoStatus || "Short continuous tour boosts Trust Score and buyer confidence"}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#0b4f3a] shrink-0">
                  {walkthroughVideo ? "Change Video" : "Select Video"}
                </span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) =>
                    validateWalkthroughVideo(
                      e.target.files?.[0],
                      (f, msg) => {
                        setWalkthroughVideo(f);
                        setVideoStatus(msg);
                      },
                      (err) => {
                        setWalkthroughVideo(null);
                        setVideoStatus(err);
                      }
                    )
                  }
                />
              </label>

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

          {published && (
            <section
              className={`animate-fade-up rounded-2xl border p-5 space-y-3 ${
                published.visibility === "landlord_only"
                  ? "bg-amber-50 border-amber-300"
                  : "bg-white border-emerald-200"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {published.visibility === "landlord_only" ? (
                    <ShieldAlert className="w-5 h-5 text-amber-700" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-[#0b4f3a]" />
                  )}
                  <h3 className="text-sm font-bold text-slate-900">
                    {published.visibility === "landlord_only"
                      ? "Saved Privately — Not Public Yet (Policy Hold)"
                      : "Verified & Published to Public Buyers"}
                  </h3>
                </div>
                <TrustBadge
                  tier={published.verification.tier}
                  score={published.verification.trust_score}
                />
              </div>

              <p className="text-xs text-slate-700">{published.verification.next_verification_step}</p>

              {(published.verification.policy_violations || []).length > 0 && (
                <div className="space-y-1.5">
                  {published.verification.policy_violations?.map((v, i) => (
                    <div
                      key={i}
                      className="text-xs bg-white rounded-lg px-3 py-2 border border-amber-200 text-slate-700"
                    >
                      <span className="font-mono font-bold text-red-700">[{v.code}]</span>{" "}
                      <strong>{v.title}:</strong> {v.detail}{" "}
                      <span className="text-[#0b4f3a] font-medium">→ {v.action_required}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {published.visibility === "landlord_only" ? (
                  <button
                    type="button"
                    onClick={() => {
                      openFixDrawer(published);
                      setPortalTab("manage");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b4f3a] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Fix &amp; Re-Verify in Manage Properties
                  </button>
                ) : (
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-4 py-2 text-xs font-semibold hover:bg-slate-800"
                  >
                    View Buyer Marketplace →
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
