"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flag,
  MapPin,
  Phone,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Video,
  X,
  XCircle,
} from "lucide-react";
import {
  assetUrl,
  formatNaira,
  generateAgreement,
  getStoredBuyerProfile,
  submitFraudReport,
} from "@/lib/api";
import type { AgreementResponse, FraudReasonCode, Listing } from "@/lib/types";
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
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);

  const photos = listing.image_urls.length > 0 ? listing.image_urls : [""];
  const safePhotoIndex = Math.min(photoIndex, photos.length - 1);

  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [agreement, setAgreement] = useState<AgreementResponse | null>(null);
  const [loadingAgreement, setLoadingAgreement] = useState(false);
  const [copied, setCopied] = useState(false);
  const [agreementError, setAgreementError] = useState("");
  const [pidginOpen, setPidginOpen] = useState(true);
  const [checklistOpen, setChecklistOpen] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<FraudReasonCode>("UPFRONT_INSPECTION_FEE");
  const [reportDetails, setReportDetails] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportStatus, setReportStatus] = useState("");

  useEffect(() => {
    Promise.resolve().then(() => {
      const buyer = getStoredBuyerProfile();
      if (buyer) {
        setBuyerName((prev) => prev || buyer.full_name);
        setReporterEmail((prev) => prev || buyer.email);
      }
    });
  }, []);

  const handleFraudReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportDetails.trim().length < 8) return;
    setReportBusy(true);
    setReportStatus("");
    try {
      const res = await submitFraudReport({
        listing_id: listing.id,
        reason_code: reportReason,
        details: reportDetails.trim(),
        reporter_name: buyerName.trim(),
        reporter_email: reporterEmail.trim(),
      });
      setReportStatus(res.message);
      setReportDetails("");
    } catch (err) {
      setReportStatus(err instanceof Error ? err.message : "Could not record fraud report.");
    } finally {
      setReportBusy(false);
    }
  };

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

  const handleDownloadTxt = () => {
    if (!agreement) return;
    const content = [
      agreement.agreement_title,
      "=".repeat(60),
      `Verification Status: ${verification.tier} (${verification.trust_score}/100)`,
      "",
      agreement.english_agreement,
      "",
      "PIDGIN PLAIN EXPLANATION:",
      ...agreement.pidgin_summary_points.map((p) => `- ${p}`),
      "",
      "BEFORE PAYING ANY MONEY CHECKLIST:",
      ...agreement.due_diligence_checklist.map((c) => `[ ] ${c}`),
      "",
      agreement.mandatory_safety_warning,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ZeroAgent-Memorandum-${listing.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (!agreement) return;
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const win = window.open("", "_blank", "width=820,height=900");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${esc(agreement.agreement_title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 36px; line-height: 1.55; }
    .hdr { border-bottom: 2px solid #0b4f3a; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: baseline; }
    .brand { font-weight: 800; font-size: 18px; color: #0b4f3a; }
    .meta { font-size: 12px; color: #475569; }
    h1 { font-size: 18px; margin: 0 0 14px; }
    pre { white-space: pre-wrap; font-family: ui-monospace, Consolas, monospace; font-size: 12px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 8px; }
    h2 { font-size: 14px; margin: 18px 0 8px; color: #0b4f3a; }
    ul { margin: 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 5px; }
    .warn { margin-top: 18px; padding: 12px; border: 1px solid #fecaca; background: #fef2f2; color: #991b1b; font-size: 12px; font-weight: 600; border-radius: 8px; }
    @media print { body { margin: 18px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <span class="brand">ZeroAgent NG — Direct Property Memorandum</span>
    <span class="meta">Trust Score: ${verification.trust_score}/100 (${esc(verification.tier)})</span>
  </div>
  <h1>${esc(agreement.agreement_title)}</h1>
  <pre>${esc(agreement.english_agreement)}</pre>
  <h2>Pidgin Plain Explanation</h2>
  <ul>${agreement.pidgin_summary_points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
  <h2>Before Paying Any Money Checklist</h2>
  <ul>${agreement.due_diligence_checklist.map((c) => `<li>&#9744; ${esc(c)}</li>`).join("")}</ul>
  <div class="warn">${esc(agreement.mandatory_safety_warning)}</div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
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
                {/* Multi-Photo Gallery & Video Player */}
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 h-52">
                    {showVideo && listing.video_url ? (
                      <video
                        src={assetUrl(listing.video_url)}
                        controls
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : photos[safePhotoIndex] ? (
                      <img
                        src={assetUrl(photos[safePhotoIndex])}
                        alt={`${listing.title} photo ${safePhotoIndex + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : null}

                    {!showVideo && photos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoIndex((i) => (i - 1 + photos.length) % photos.length)
                          }
                          aria-label="Previous photo"
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoIndex((i) => (i + 1) % photos.length)}
                          aria-label="Next photo"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                      {!showVideo && (
                        <span className="rounded-full bg-slate-900/80 text-white text-[10px] font-semibold px-2 py-0.5">
                          {safePhotoIndex + 1} / {photos.length} photos
                        </span>
                      )}
                      {listing.video_url && (
                        <button
                          type="button"
                          onClick={() => setShowVideo((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0b4f3a] text-white text-[10px] font-semibold px-2.5 py-0.5 cursor-pointer"
                        >
                          <Video className="w-3 h-3" />
                          {showVideo ? "View Photos" : "Watch Walkthrough"}
                        </button>
                      )}
                    </div>
                  </div>

                  {photos.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {photos.map((url, idx) => (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          onClick={() => {
                            setShowVideo(false);
                            setPhotoIndex(idx);
                          }}
                          className={`w-12 h-10 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                            !showVideo && safePhotoIndex === idx
                              ? "border-[#0b4f3a]"
                              : "border-slate-200 opacity-75 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={assetUrl(url)}
                            alt={`Thumbnail ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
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

                  <div className="border-t border-slate-100 pt-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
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

                    {listing.bank_account_holder && (
                      <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-2.5 py-2 text-[11px] text-emerald-950 space-y-0.5">
                        <div className="font-semibold flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#0b4f3a]" />
                          Verified Payout Recipient: {listing.bank_account_holder}
                        </div>
                        <div className="text-emerald-800">
                          {listing.bank_name || "Bank"}
                          {listing.bank_account_last4 ? ` · ••••${listing.bank_account_last4}` : ""} — NEVER transfer to any mismatched name or pay inspection fees.
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-400">
                        {listing.challenge_code ? `Video Code: ${listing.challenge_code}` : "Zero upfront viewing fee"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReportOpen((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:text-red-800 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                        {reportOpen ? "Close Report" : "Report Fraud / Fee Trap"}
                      </button>
                    </div>

                    {reportOpen && (
                      <form
                        onSubmit={handleFraudReport}
                        className="rounded-xl border border-red-200 bg-red-50/60 p-3 space-y-2.5 text-xs"
                      >
                        <div className="font-semibold text-red-900">
                          Report Impersonation or Prohibited Fee Demand
                        </div>
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value as FraudReasonCode)}
                          className="w-full rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="UPFRONT_INSPECTION_FEE">Asked for inspection / form fee</option>
                          <option value="WRONG_PROPERTY_IMPERSONATION">
                            Took me to someone else&apos;s property
                          </option>
                          <option value="BANK_NAME_MISMATCH">Bank account name differed from owner</option>
                          <option value="STOLEN_PHOTOS">Stolen photos or false location</option>
                          <option value="OTHER_SCAM">Other scam attempt</option>
                        </select>
                        <textarea
                          rows={2}
                          required
                          minLength={8}
                          value={reportDetails}
                          onChange={(e) => setReportDetails(e.target.value)}
                          placeholder="Describe what happened (date, demand made, wrong building, mismatched bank name)..."
                          className="w-full rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        {!reporterEmail && (
                          <input
                            type="email"
                            value={reporterEmail}
                            onChange={(e) => setReporterEmail(e.target.value)}
                            placeholder="Your email (optional, for case updates)"
                            className="w-full rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                        )}
                        <button
                          type="submit"
                          disabled={reportBusy}
                          className="w-full rounded-lg bg-red-700 hover:bg-red-800 text-white py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {reportBusy ? "Submitting..." : "Submit Fraud Report"}
                        </button>
                        {reportStatus && (
                          <div className="text-[11px] font-medium text-red-900">{reportStatus}</div>
                        )}
                      </form>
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-sm text-slate-900">
                        {agreement.agreement_title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyAgreement}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copied ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadTxt}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download .txt
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0b4f3a] hover:bg-[#083d2d] text-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print / Save PDF
                        </button>
                      </div>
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
