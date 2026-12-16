"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Copy,
  MapPin,
  Phone,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { assetUrl, formatNaira, generateAgreement } from "@/lib/api";
import type { AgreementResponse, Listing } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";

type ModalTab = "overview" | "audit" | "agreement";

function AccordionRow({
  title,
  statusText,
  statusTone,
  defaultOpen = false,
  children,
}: {
  title: string;
  statusText: string;
  statusTone: "good" | "warn" | "bad";
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const pillClass =
    statusTone === "good"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : statusTone === "warn"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-red-50 text-red-800 border-red-200";

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
      >
        <span className="text-sm font-semibold text-slate-900">{title}</span>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${pillClass}`}>
            {statusText}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>
      <div className="accordion-panel" data-open={open}>
        <div className="accordion-inner">
          <div className="px-4 pb-3.5 pt-1 text-xs text-slate-600 border-t border-slate-100 space-y-1.5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ListingDetailModal({
  listing,
  language = "en",
  onClose,
}: {
  listing: Listing;
  language?: "en" | "pidgin";
  onClose: () => void;
}) {
  const { verification } = listing;
  const isQuarantined = verification.tier === "High Scam Risk — Quarantined";

  const [activeTab, setActiveTab] = useState<ModalTab>(isQuarantined ? "audit" : "overview");
  const [showPidgin, setShowPidgin] = useState(language === "pidgin");
  const [repairsOpen, setRepairsOpen] = useState(false);

  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [agreement, setAgreement] = useState<AgreementResponse | null>(null);
  const [loadingAgreement, setLoadingAgreement] = useState(false);
  const [copied, setCopied] = useState(false);
  const [agreementError, setAgreementError] = useState("");
  const [pidginOpen, setPidginOpen] = useState(true);
  const [checklistOpen, setChecklistOpen] = useState(false);

  const handleGenerateAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim()) return;
    setLoadingAgreement(true);
    setAgreementError("");
    try {
      const res = await generateAgreement({
        listing_id: listing.id,
        buyer_or_tenant_name: buyerName.trim(),
        buyer_or_tenant_phone: buyerPhone.trim(),
      });
      setAgreement(res);
    } catch {
      setAgreementError("Could not generate agreement right now.");
    } finally {
      setLoadingAgreement(false);
    }
  };

  const handleCopyAgreement = async () => {
    if (!agreement) return;
    await navigator.clipboard.writeText(
      `${agreement.agreement_title}\n\n${agreement.english_agreement}\n\n${agreement.mandatory_safety_warning}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl border border-slate-200 overflow-hidden">
        {/* Clean Header */}
        <div className="px-5 pt-4 pb-0 border-b border-slate-200 bg-white">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <TrustBadge tier={verification.tier} score={verification.trust_score} />
              </div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">{listing.title}</h2>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {listing.neighborhood}, {listing.lga} · {listing.state}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3 Clean Tabs */}
          <div className="flex items-center gap-6 mt-4">
            {[
              { id: "overview", label: "Overview" },
              { id: "audit", label: "Trust Audit" },
              ...(!isQuarantined ? [{ id: "agreement", label: "Direct Agreement" }] : []),
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ModalTab)}
                  className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
                    active
                      ? "border-[#0b4f3a] text-[#0b4f3a]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-[#f8fafc]">
          {activeTab === "overview" && (
            <div className="animate-fade-up space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-white h-52">
                  {listing.image_urls[0] && (
                    <img
                      src={assetUrl(listing.image_urls[0])}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-500">Direct Owner Price</div>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-2xl font-bold text-slate-900">
                        {formatNaira(listing.price_ngn)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {listing.price_unit === "per_year" ? "/ year" : "outright"}
                      </span>
                    </div>

                    {!isQuarantined ? (
                      <div className="mt-2.5 text-xs text-slate-600 space-y-1">
                        <div className="font-semibold text-[#047857]">
                          Saves {formatNaira(verification.pricing_audit.estimated_agent_fee_saved_ngn)} in agent fees
                        </div>
                        <div>
                          With agent:{" "}
                          <span className="line-through text-slate-400">
                            {formatNaira(verification.pricing_audit.typical_total_with_agent_ngn)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2.5 rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-800 font-medium flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{verification.next_verification_step}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <div className="text-slate-400">Owner</div>
                      <div className="font-semibold text-slate-900">{listing.landlord_name}</div>
                    </div>
                    {!isQuarantined && (
                      <a
                        href={`tel:${listing.landlord_phone}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b4f3a] hover:bg-[#083d2d] text-white px-3 py-2 text-xs font-semibold transition"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call Owner
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Description with EN / Pidgin toggle */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">Property Summary</span>
                  <div className="inline-flex rounded-md border border-slate-200 p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setShowPidgin(false)}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        !showPidgin ? "bg-slate-900 text-white" : "text-slate-600"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPidgin(true)}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        showPidgin ? "bg-slate-900 text-white" : "text-slate-600"
                      }`}
                    >
                      Pidgin
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {showPidgin ? listing.pidgin_summary : listing.description}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {listing.amenities.map((am) => (
                    <span
                      key={am}
                      className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full"
                    >
                      {am}
                    </span>
                  ))}
                </div>
              </div>

              {/* Collapsible Repair Offset Details */}
              {verification.repair_estimate.estimated_cost_ngn > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setRepairsOpen((v) => !v)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Estimated Repair Breakdown · {formatNaira(verification.repair_estimate.estimated_cost_ngn)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {verification.repair_estimate.recommended_rent_offset_months > 0
                          ? `Eligible for ${verification.repair_estimate.recommended_rent_offset_months}-month Rent-to-Fix offset`
                          : "Estimated clearing / touch-up items"}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        repairsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <div className="accordion-panel" data-open={repairsOpen}>
                    <div className="accordion-inner">
                      <div className="px-4 pb-3.5 pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                        <p>{verification.repair_estimate.summary}</p>
                        <ul className="space-y-1">
                          {verification.repair_estimate.checklist.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "audit" && (
            <div className="animate-fade-up space-y-3">
              {/* Score Header */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">Verification Confidence Score</div>
                  <div className="text-2xl font-bold text-slate-900">
                    {verification.trust_score} <span className="text-sm font-normal text-slate-400">/ 100</span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 max-w-sm">
                  {verification.next_verification_step}
                </div>
              </div>

              {/* Collapsible Audit Accordions */}
              <AccordionRow
                title="Document OCR & Ownership Link"
                statusText={
                  verification.document_audit.name_matches_landlord === false
                    ? "Mismatch"
                    : verification.document_audit.submitted_doc_types.length > 0
                    ? "Matched"
                    : "Pending"
                }
                statusTone={
                  verification.document_audit.name_matches_landlord === false
                    ? "bad"
                    : verification.document_audit.submitted_doc_types.length > 0
                    ? "good"
                    : "warn"
                }
                defaultOpen={isQuarantined}
              >
                <div>
                  <strong>Documents:</strong>{" "}
                  {verification.document_audit.submitted_doc_types.join(", ") || "None"}
                </div>
                <div>
                  <strong>Extracted Owner:</strong>{" "}
                  {verification.document_audit.extracted_owner_name || "N/A"}
                </div>
                <div>
                  <strong>Reference ID:</strong>{" "}
                  <span className="font-mono">
                    {verification.document_audit.extracted_reference_id || "Pending"}
                  </span>
                </div>
                <p>{verification.document_audit.notes}</p>
              </AccordionRow>

              <AccordionRow
                title="Photo Authenticity & Wall-Warning Scan"
                statusText={
                  verification.photo_audit.watermark_or_reused_detected ||
                  verification.photo_audit.dispute_or_demolition_sign_detected
                    ? "Flagged"
                    : "Clear"
                }
                statusTone={
                  verification.photo_audit.watermark_or_reused_detected ||
                  verification.photo_audit.dispute_or_demolition_sign_detected
                    ? "bad"
                    : "good"
                }
              >
                <div>
                  <strong>Condition:</strong> {verification.photo_audit.detected_condition}
                </div>
                <div>
                  <strong>Watermarks / Reused Photos:</strong>{" "}
                  {verification.photo_audit.watermark_or_reused_detected ? "Detected" : "None detected"}
                </div>
                <div>
                  <strong>Dispute / Demolition Markings:</strong>{" "}
                  {verification.photo_audit.dispute_or_demolition_sign_detected ? "Detected" : "None detected"}
                </div>
                <p>{verification.photo_audit.notes}</p>
              </AccordionRow>

              <AccordionRow
                title="Area Price & Anomaly Benchmark"
                statusText={verification.pricing_audit.assessment}
                statusTone={
                  verification.pricing_audit.assessment === "Suspicious Bait Price"
                    ? "bad"
                    : verification.pricing_audit.assessment === "Above Market — Coach to Reduce"
                    ? "warn"
                    : "good"
                }
              >
                <div>
                  <strong>Local Range:</strong>{" "}
                  {formatNaira(verification.pricing_audit.benchmark_min_ngn)} –{" "}
                  {formatNaira(verification.pricing_audit.benchmark_max_ngn)}
                </div>
                <div>
                  <strong>Variance vs. Median:</strong> {verification.pricing_audit.variance_percent}%
                </div>
                <p>{verification.pricing_audit.coaching_tip}</p>
              </AccordionRow>

              <AccordionRow
                title="Flood & Neighborhood Risk"
                statusText={`${verification.flood_risk_level} Risk`}
                statusTone={
                  verification.flood_risk_level === "High"
                    ? "bad"
                    : verification.flood_risk_level === "Moderate"
                    ? "warn"
                    : "good"
                }
              >
                <p>{verification.flood_risk_note}</p>
              </AccordionRow>

              {/* Audit Flags */}
              <div className="space-y-2 pt-1">
                {verification.flags.map((flag, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs flex items-start gap-2.5"
                  >
                    {flag.severity === "green" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : flag.severity === "yellow" ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="text-slate-600">
                      <span className="font-semibold text-slate-900">{flag.title}:</span>{" "}
                      {flag.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "agreement" && !isQuarantined && (
            <div className="animate-fade-up space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Draft Zero-Agent Direct Agreement
                  </h3>
                  <p className="text-xs text-slate-500">
                    Generates a plain-English memorandum, Pidgin summary, and due-diligence checklist.
                  </p>
                </div>

                <form onSubmit={handleGenerateAgreement} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Your Full Name (e.g., Iniobong Ekpo)"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#0b4f3a]"
                  />
                  <input
                    type="text"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="sm:w-40 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#0b4f3a]"
                  />
                  <button
                    type="submit"
                    disabled={loadingAgreement}
                    className="rounded-lg bg-[#0b4f3a] hover:bg-[#083d2d] disabled:opacity-60 text-white px-4 py-2 text-sm font-semibold transition cursor-pointer"
                  >
                    {loadingAgreement ? "Drafting..." : "Generate"}
                  </button>
                </form>

                {agreementError && <p className="text-xs text-red-600">{agreementError}</p>}
              </div>

              {agreement && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-semibold text-sm text-slate-900">
                        {agreement.agreement_title}
                      </h4>
                      <button
                        type="button"
                        onClick={handleCopyAgreement}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 overflow-x-auto">
                      {agreement.english_agreement}
                    </pre>
                  </div>

                  {/* Collapsible Pidgin Summary & Checklist */}
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setPidginOpen((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between text-sm font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
                    >
                      <span>Pidgin Plain Summary</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          pidginOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <div className="accordion-panel" data-open={pidginOpen}>
                      <div className="accordion-inner">
                        <ul className="px-4 pb-3.5 pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                          {agreement.pidgin_summary_points.map((pt, idx) => (
                            <li key={idx}>• {pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setChecklistOpen((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between text-sm font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
                    >
                      <span>Before Paying Any Money Checklist</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          checklistOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <div className="accordion-panel" data-open={checklistOpen}>
                      <div className="accordion-inner">
                        <ul className="px-4 pb-3.5 pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                          {agreement.due_diligence_checklist.map((step, idx) => (
                            <li key={idx}>✓ {step}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">
                    {agreement.mandatory_safety_warning}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
