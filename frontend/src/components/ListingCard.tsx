"use client";

import { useState } from "react";
import { BedDouble, Droplets, Heart, MapPin, Maximize2, ShieldAlert, Sparkles, Video } from "lucide-react";
import { assetUrl, dealTypeLabel, formatNaira } from "@/lib/api";
import type { Listing } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";

const SAVED_KEY = "zeroagent_saved_ids_v1";

function readSavedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]") as string[];
  } catch {
    return [];
  }
}

export function ListingCard({
  listing,
  language = "en",
  index = 0,
  onSelect,
  onSavedChange,
}: {
  listing: Listing;
  language?: "en" | "pidgin";
  index?: number;
  onSelect: (listing: Listing) => void;
  onSavedChange?: () => void;
}) {
  const { verification } = listing;
  const isQuarantined = verification.tier === "High Scam Risk — Quarantined";
  const imgSrc = assetUrl(listing.image_urls[0] || "");
  const [saved, setSaved] = useState<boolean>(() => readSavedIds().includes(listing.id));

  const toggleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    const current = readSavedIds();
    const next = current.includes(listing.id)
      ? current.filter((id) => id !== listing.id)
      : [...current, listing.id];
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    setSaved(next.includes(listing.id));
    window.dispatchEvent(new CustomEvent("zeroagent:saved-change"));
    onSavedChange?.();
  };

  return (
    <article
      onClick={() => onSelect(listing)}
      style={{ animationDelay: `${Math.min(index * 55, 250)}ms` }}
      className={`animate-fade-up group cursor-pointer rounded-2xl border bg-white overflow-hidden shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl flex flex-col ${
        isQuarantined
          ? "border-red-200 hover:border-red-300"
          : "border-slate-200/90 hover:border-[#0b4f3a]/40"
      }`}
    >
      {/* Rich Photorealistic Container */}
      <div className="relative h-52 w-full bg-slate-100 overflow-hidden">
        {imgSrc && (
          <img
            src={imgSrc}
            alt={listing.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/5 to-transparent" />

        {/* Top-left refined Deal Type pill */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md shadow-xs ${
              isQuarantined
                ? "bg-red-700/90 text-white"
                : listing.deal_type === "rent_to_fix"
                ? "bg-amber-400/95 text-slate-950"
                : "bg-white/90 text-slate-900"
            }`}
          >
            {listing.deal_type === "rent_to_fix" && <Sparkles className="w-3 h-3" />}
            {dealTypeLabel(listing.deal_type)}
          </span>
          {listing.video_url && !isQuarantined && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 backdrop-blur-md text-white px-2 py-1 text-[10px] font-semibold">
              <Video className="w-3 h-3" />
              Video
            </span>
          )}
        </div>

        {/* Top-right Bookmark Heart */}
        {!isQuarantined && (
          <button
            type="button"
            onClick={toggleSave}
            aria-label={saved ? "Remove from saved" : "Save property"}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center shadow-xs hover:scale-110 transition cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                saved ? "fill-red-500 text-red-500" : "text-slate-700"
              }`}
            />
          </button>
        )}

        {/* Bottom-left frosted Trust Score Pill */}
        <div className="absolute bottom-3 left-3">
          <TrustBadge tier={verification.tier} score={verification.trust_score} overlay />
        </div>
      </div>

      {/* Clean Card Content */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-xl font-extrabold text-slate-900 tracking-tight">
                {formatNaira(listing.price_ngn)}
              </span>
              <span className="text-xs font-medium text-slate-500 ml-1">
                {listing.price_unit === "per_year" ? "/ yr" : "outright"}
              </span>
            </div>

            {!isQuarantined && verification.pricing_audit.estimated_agent_fee_saved_ngn > 0 ? (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
                Save {formatNaira(verification.pricing_audit.estimated_agent_fee_saved_ngn)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                <ShieldAlert className="w-3 h-3" />
                Blocked
              </span>
            )}
          </div>

          <h3 className="font-bold text-[15px] text-slate-900 leading-snug line-clamp-1 group-hover:text-[#0b4f3a] transition-colors">
            {listing.title}
          </h3>

          <p className="text-xs font-medium text-slate-500 flex items-center gap-1 line-clamp-1">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0b4f3a]" />
            <span>
              {listing.neighborhood}, {listing.lga} · {listing.state}
            </span>
          </p>

          {language === "pidgin" && (
            <p className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5 line-clamp-2 mt-1">
              {listing.pidgin_summary}
            </p>
          )}
        </div>

        {/* Tailored Spec Footer */}
        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            {listing.deal_type === "buy_land" ? (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {listing.land_size_sqm || 600} sqm ·{" "}
                  {verification.document_audit.submitted_doc_types[0] || "Survey"}
                </span>
              </>
            ) : (
              <>
                <BedDouble className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {listing.bedrooms || 1} Bed · {verification.photo_audit.detected_condition}
                </span>
              </>
            )}
          </span>

          <span className="inline-flex items-center gap-1 text-slate-500">
            <Droplets className="w-3.5 h-3.5 text-sky-600" />
            {verification.flood_risk_level}
          </span>
        </div>
      </div>
    </article>
  );
}
