"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileCheck2,
  Hammer,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { assetUrl, formatNaira, generateAgreement } from "@/lib/api";
import type { AgreementResponse, Listing } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";

export function ListingDetailModal({
  listing,
  onClose,
}: {
  listing: Listing;
  onClose: () => void;
}) {
  const { verification } = listing;
  const isQuarantined = verification.tier === "High Scam Risk — Quarantined";
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [agreement, setAgreement] = useState<AgreementResponse | null>(null);
  const [loadingAgreement, setLoadingAgreement] = useState(false);
  const [copied, setCopied] = useState(false);
  const [agreementError, setAgreementError] = useState("");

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
      setAgreementError("Could not generate agreement right now. Check backend connection.");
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
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <TrustBadge tier={verification.tier} score={verification.trust_score} />
              <span className="text-xs font-medium text-slate-500">
                Audited by: {verification.ai_mode === "gemini" ? "Gemini Vision + Rules" : "ZeroAgent Audit Engine"}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">{listing.title}</h2>
            <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-700" />
              {listing.neighborhood}, {listing.lga} LGA, {listing.state} State
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Top split: Photo + Pricing Savings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-60">
              {listing.image_urls[0] && (
                <img
                  src={assetUrl(listing.image_urls[0])}
                  alt={listing.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Direct Owner Price (0% Agent Fee)
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {formatNaira(listing.price_ngn)}
                  </span>
                  <span className="text-sm text-slate-600">
                    {listing.price_unit === "per_year" ? "per year" : "outright"}
                  </span>
                </div>

                {!isQuarantined ? (
                  <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 space-y-1">
                    <div className="font-bold text-emerald-800">
                      You save {formatNaira(verification.pricing_audit.estimated_agent_fee_saved_ngn)} upfront!
                    </div>
                    <div>
                      Typical agent-listed total:{" "}
                      <span className="line-through text-slate-500">
                        {formatNaira(verification.pricing_audit.typical_total_with_agent_ngn)}
                      </span>{" "}
                      ({verification.pricing_audit.assessment})
                    </div>
                    <div className="text-emerald-700">{verification.pricing_audit.coaching_tip}</div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-900 font-semibold flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{verification.next_verification_step}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-slate-500">Direct Landlord / Seller</div>
                  <div className="font-bold text-slate-900">{listing.landlord_name}</div>
                </div>
                {!isQuarantined && (
                  <a
                    href={`tel:${listing.landlord_phone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white px-3 py-2 font-semibold transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {listing.landlord_phone}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Description + Pidgin summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">Property Details</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{listing.description}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">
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

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="text-sm font-bold text-amber-900 mb-1.5">Pidgin Quick Summary</h3>
              <p className="text-sm text-amber-950 leading-relaxed">{listing.pidgin_summary}</p>
              <div className="mt-3 text-xs text-amber-900 bg-white/80 rounded-lg p-2.5 border border-amber-200">
                <strong>Flood &amp; Area Risk ({verification.flood_risk_level}):</strong>{" "}
                {verification.flood_risk_note}
              </div>
            </div>
          </div>

          {/* AI Trust & Verification Breakdown */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-700" />
                2-Tier AI Verification &amp; Scam Audit
              </h3>
              <span className="text-xs font-semibold text-slate-600">
                Area Benchmark: {formatNaira(verification.pricing_audit.benchmark_min_ngn)} –{" "}
                {formatNaira(verification.pricing_audit.benchmark_max_ngn)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                <div className="font-bold text-slate-800">Document OCR &amp; Title Check</div>
                <div>
                  Docs:{" "}
                  <span className="font-medium">
                    {verification.document_audit.submitted_doc_types.join(", ") || "None"}
                  </span>
                </div>
                <div>
                  Extracted Owner:{" "}
                  <span className="font-medium">
                    {verification.document_audit.extracted_owner_name || "N/A"}
                  </span>
                </div>
                <div>
                  Ref ID:{" "}
                  <span className="font-mono text-[11px]">
                    {verification.document_audit.extracted_reference_id || "Pending"}
                  </span>
                </div>
                <p className="text-slate-600 pt-1">{verification.document_audit.notes}</p>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                <div className="font-bold text-slate-800">Photo &amp; Wall-Warning Scan</div>
                <div>
                  Condition: <span className="font-semibold">{verification.photo_audit.detected_condition}</span>
                </div>
                <div>
                  Watermark/Recycled:{" "}
                  <span className={verification.photo_audit.watermark_or_reused_detected ? "text-red-600 font-bold" : "text-emerald-700 font-semibold"}>
                    {verification.photo_audit.watermark_or_reused_detected ? "FLAGGED" : "Clear"}
                  </span>
                </div>
                <div>
                  Dispute/Demolition Sign:{" "}
                  <span className={verification.photo_audit.dispute_or_demolition_sign_detected ? "text-red-600 font-bold" : "text-emerald-700 font-semibold"}>
                    {verification.photo_audit.dispute_or_demolition_sign_detected ? "FLAGGED" : "None"}
                  </span>
                </div>
                <p className="text-slate-600 pt-1">{verification.photo_audit.notes}</p>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                <div className="font-bold text-slate-800">Next Verification Step</div>
                <p className="text-slate-700 leading-relaxed">{verification.next_verification_step}</p>
              </div>
            </div>

            {/* Flags */}
            <div className="space-y-2">
              {verification.flags.map((flag, i) => (
                <div
                  key={`${flag.title}-${i}`}
                  className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
                    flag.severity === "green"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : flag.severity === "yellow"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {flag.severity === "green" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : flag.severity === "yellow" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-bold">{flag.title}:</span> {flag.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Scrap-to-Value / Repair Offset Card */}
          {verification.repair_estimate.estimated_cost_ngn > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <Hammer className="w-4 h-4 text-amber-700" />
                Scrap-to-Value True Cost &amp; Repair Estimate (
                {formatNaira(verification.repair_estimate.estimated_cost_ngn)})
              </h3>
              <p className="text-xs text-amber-900">{verification.repair_estimate.summary}</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-amber-950 pt-1">
                {verification.repair_estimate.checklist.map((item) => (
                  <li key={item} className="bg-white/80 rounded-md px-2.5 py-1.5 border border-amber-200">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Direct Agreement & Due Diligence Generator */}
          {!isQuarantined && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-700" />
                Generate Zero-Agent Direct Agreement &amp; Safety Checklist
              </h3>
              <form onSubmit={handleGenerateAgreement} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Your Full Name (e.g., Iniobong Ekpo)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <input
                  type="text"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="sm:w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="submit"
                  disabled={loadingAgreement}
                  className="rounded-lg bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white px-4 py-2 text-sm font-semibold transition cursor-pointer"
                >
                  {loadingAgreement ? "Drafting..." : "Draft Agreement"}
                </button>
              </form>

              {agreementError && <p className="text-xs text-red-600">{agreementError}</p>}

              {agreement && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 mt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-slate-900">{agreement.agreement_title}</h4>
                    <button
                      type="button"
                      onClick={handleCopyAgreement}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copied ? "Copied!" : "Copy Draft"}
                    </button>
                  </div>

                  <pre className="whitespace-pre-wrap text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 overflow-x-auto">
                    {agreement.english_agreement}
                  </pre>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
                      <div className="font-bold text-amber-900 mb-1">Pidgin Plain Explanation</div>
                      <ul className="space-y-1 text-amber-950">
                        {agreement.pidgin_summary_points.map((pt, idx) => (
                          <li key={idx}>• {pt}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
                      <div className="font-bold text-emerald-900 mb-1">Before Paying Any Kobo Checklist</div>
                      <ul className="space-y-1 text-emerald-950">
                        {agreement.due_diligence_checklist.map((step, idx) => (
                          <li key={idx}>✓ {step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <p className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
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
