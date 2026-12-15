"use client";

import { Droplets, Hammer, MapPin, ShieldAlert, Wallet } from "lucide-react";
import { assetUrl, dealTypeLabel, formatNaira } from "@/lib/api";
import type { Listing } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";

export function ListingCard({
  listing,
  onSelect,
}: {
  listing: Listing;
  onSelect: (listing: Listing) => void;
}) {
  const { verification } = listing;
  const isQuarantined = verification.tier === "High Scam Risk — Quarantined";
  const imgSrc = assetUrl(listing.image_urls[0] || "");

  return (
    <article
      onClick={() => onSelect(listing)}
      className={`group cursor-pointer rounded-2xl border bg-white overflow-hidden shadow-sm hover:shadow-md transition flex flex-col ${
        isQuarantined ? "border-red-300 ring-1 ring-red-200" : "border-slate-200 hover:border-emerald-300"
      }`}
    >
      <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
        {imgSrc && (
          <img
            src={imgSrc}
            alt={listing.title}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
          />
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-slate-900/80 backdrop-blur text-white text-[11px] font-semibold px-2.5 py-1">
            {dealTypeLabel(listing.deal_type)}
          </span>
          {listing.is_distress_or_scrap && !isQuarantined && (
            <span className="rounded-full bg-amber-500 text-white text-[11px] font-bold px-2.5 py-1 inline-flex items-center gap-1">
              <Hammer className="w-3 h-3" />
              Distress / Scrap
            </span>
          )}
        </div>
        <div className="absolute bottom-3 left-3">
          <TrustBadge tier={verification.tier} score={verification.trust_score} />
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1 text-xs font-medium text-emerald-700 mb-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>
              {listing.neighborhood}, {listing.lga} • {listing.state}
            </span>
          </div>

          <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2 group-hover:text-emerald-800 transition">
            {listing.title}
          </h3>

          <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{listing.pidgin_summary}</p>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-xl font-extrabold text-slate-900">
                {formatNaira(listing.price_ngn)}
              </span>
              <span className="text-xs text-slate-500 ml-1">
                {listing.price_unit === "per_year" ? "/ yr" : "outright"}
              </span>
            </div>

            {!isQuarantined && verification.pricing_audit.estimated_agent_fee_saved_ngn > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 text-emerald-800 px-2 py-0.5 text-[11px] font-bold border border-emerald-200">
                <Wallet className="w-3 h-3" />
                Save {formatNaira(verification.pricing_audit.estimated_agent_fee_saved_ngn)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-red-50 text-red-700 px-2 py-0.5 text-[11px] font-bold border border-red-200">
                <ShieldAlert className="w-3 h-3" />
                Blocked Scam
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-600" />
              Flood Risk: <strong className="text-slate-700">{verification.flood_risk_level}</strong>
            </span>
            <span className="font-semibold text-emerald-700 group-hover:underline">
              View Trust Audit →
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
