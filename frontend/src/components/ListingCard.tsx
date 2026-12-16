"use client";

import { MapPin } from "lucide-react";
import { assetUrl, formatNaira } from "@/lib/api";
import type { Listing } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";

export function ListingCard({
  listing,
  language = "en",
  index = 0,
  onSelect,
}: {
  listing: Listing;
  language?: "en" | "pidgin";
  index?: number;
  onSelect: (listing: Listing) => void;
}) {
  const { verification } = listing;
  const isQuarantined = verification.tier === "High Scam Risk — Quarantined";
  const imgSrc = assetUrl(listing.image_urls[0] || "");

  const specLine =
    listing.deal_type === "buy_land"
      ? `${listing.land_size_sqm || 600} sqm · ${
          verification.document_audit.submitted_doc_types[0] || "Survey Plan"
        } · Flood: ${verification.flood_risk_level}`
      : `${listing.bedrooms || 1} Bed · ${
          verification.photo_audit.detected_condition
        } · Flood: ${verification.flood_risk_level}`;

  return (
    <article
      onClick={() => onSelect(listing)}
      style={{ animationDelay: `${Math.min(index * 45, 220)}ms` }}
      className={`animate-fade-up group cursor-pointer rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col ${
        isQuarantined
          ? "border-red-200 hover:border-red-300"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      {/* Clean Photo-First Container (Max 1 Trust Pill) */}
      <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
        {imgSrc && (
          <img
            src={imgSrc}
            alt={listing.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute bottom-3 left-3">
          <TrustBadge tier={verification.tier} score={verification.trust_score} overlay />
        </div>
        {listing.deal_type === "rent_to_fix" && !isQuarantined && (
          <span className="absolute top-3 left-3 rounded-full bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-0.5">
            Rent-to-Fix
          </span>
        )}
      </div>

      {/* 4 Clean Scannable Lines */}
      <div className="p-4 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">
              {formatNaira(listing.price_ngn)}
            </span>
            <span className="text-xs text-slate-500 ml-1">
              {listing.price_unit === "per_year" ? "/ yr" : "outright"}
            </span>
          </div>

          {!isQuarantined && verification.pricing_audit.estimated_agent_fee_saved_ngn > 0 ? (
            <span className="text-xs font-semibold text-[#047857]">
              Save {formatNaira(verification.pricing_audit.estimated_agent_fee_saved_ngn)}
            </span>
          ) : (
            <span className="text-xs font-semibold text-red-700">Scam Blocked</span>
          )}
        </div>

        <h3 className="font-semibold text-[15px] text-slate-900 line-clamp-1 group-hover:text-[#0b4f3a] transition-colors">
          {listing.title}
        </h3>

        <p className="text-xs text-slate-500 flex items-center gap-1 line-clamp-1">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span>
            {listing.neighborhood}, {listing.lga} · {listing.state}
          </span>
        </p>

        <p className="text-xs text-slate-600 pt-1.5 border-t border-slate-100 line-clamp-1">
          {language === "pidgin" ? listing.pidgin_summary : specLine}
        </p>
      </div>
    </article>
  );
}
