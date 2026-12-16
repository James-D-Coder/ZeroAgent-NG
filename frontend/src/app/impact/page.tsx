"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Droplets } from "lucide-react";
import { fetchBenchmarks, formatNaira } from "@/lib/api";
import type { BenchmarksPayload } from "@/lib/types";

const SUPPLY_PILLARS = [
  {
    title: "1. Eliminating 15%–25% Agent & Legal Markup",
    detail:
      "Removing traditional agency, legal, and inspection fees immediately lowers move-in cost for tenants and buyers without reducing what the landlord receives.",
  },
  {
    title: "2. Verification Scouts on Flat Bounty",
    detail:
      "Instead of commission agents inflating prices, trained local youth and NYSC scouts earn a small flat fee strictly to capture live GPS photos and owner documents.",
  },
  {
    title: "3. Unlocking Scrap Homes via Rent-to-Fix",
    detail:
      "Abandoned or incomplete properties list at low distress rates; AI estimates essential repairs and drafts a receipt-backed rent-offset agreement.",
  },
  {
    title: "4. Honest 2-Tier Verification",
    detail:
      "Tier 1 AI audits document owner names, wall dispute markings, and area price anomalies; Tier 2 confirms Survey Plan charting at State Lands Registries.",
  },
];

const POLICY_RULES = [
  {
    code: "POL-01_NON_PROPERTY_PHOTO",
    desc: "Gate 0 rejects unrelated images (selfies, shoes, laptops, cars, or room/land mismatches) and holds the listing privately until real property photos are uploaded.",
  },
  {
    code: "POL-02_SCREENSHOT_OR_WATERMARK",
    desc: "Prohibits cropped classifieds screenshots, external watermarks, and duplicate photos reused across separate owner accounts.",
  },
  {
    code: "POL-03_DOC_OR_IDENTITY_MISMATCH",
    desc: "Requires real ID/title/utility evidence (checkboxes alone earn 0 points) and blocks public listing if extracted owner or address disagrees.",
  },
  {
    code: "POL-04_PROHIBITED_UPFRONT_FEE",
    desc: "Forbids inspection, registration, or transport fees prior to physical viewing.",
  },
  {
    code: "POL-05_BAIT_PRICE_OR_DISPUTE",
    desc: "Quarantines extreme below-market bait traps without distress/title proof and flags wall dispute/demolition markings.",
  },
];

export default function ImpactPage() {
  const [data, setData] = useState<BenchmarksPayload | null>(null);
  const [stateFilter, setStateFilter] = useState("All");
  const [openPillar, setOpenPillar] = useState<number | null>(0);

  useEffect(() => {
    fetchBenchmarks().then(setData).catch(() => null);
  }, []);

  const filteredAreas = (data?.areas || []).filter(
    (a) => stateFilter === "All" || a.state === stateFilter
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
      <section className="space-y-1.5 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Market Index &amp; Affordability Benchmarks
        </h1>
        <p className="text-sm text-slate-500">
          Real Cross River, Lagos, and national neighborhood price bands powering ZeroAgent&apos;s
          scam detection and distress-deal verification.
        </p>
      </section>

      {/* Clean Impact Summary (Moved off Home fold) */}
      {data && (
        <section className="animate-fade-up grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Agent Fees Saved</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {formatNaira(data.impact.total_agent_fees_saved_ngn)}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Verified / Pre-Screened</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {data.impact.verified_or_prescreened_count} Deals
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Scam Traps Blocked</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {data.impact.scams_quarantined_count} Quarantined
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Benchmark Hubs</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {data.impact.states_covered.length} States
            </div>
          </div>
        </section>
      )}

      {/* Localized Benchmark Table */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Neighborhood Price &amp; Flood Risk Reference
            </h2>
            <p className="text-xs text-slate-500">
              Used to distinguish genuine distress deals from bait-price scams.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["All", "Cross River", "Lagos", "FCT Abuja", "Rivers"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStateFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  stateFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5 pr-4">Self-Con / Yr</th>
                <th className="py-2.5 pr-4">2-Bed / Yr</th>
                <th className="py-2.5 pr-4">Land Plot</th>
                <th className="py-2.5 pr-4">Agent Cut Removed</th>
                <th className="py-2.5 pr-4">Flood Risk</th>
                <th className="py-2.5">Accepted Title Proof</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAreas.map((area) => (
                <tr key={`${area.state}-${area.neighborhood}`} className="hover:bg-slate-50">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900">{area.neighborhood}</div>
                    <div className="text-slate-500">
                      {area.lga}, {area.state}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    {formatNaira(area.rent_selfcon_range[0])} – {formatNaira(area.rent_selfcon_range[1])}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    {formatNaira(area.rent_2bed_range[0])} – {formatNaira(area.rent_2bed_range[1])}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    {formatNaira(area.land_plot_range[0])} – {formatNaira(area.land_plot_range[1])}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[#047857]">
                    {Math.round(area.typical_agent_legal_pct * 100)}%
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium border ${
                        area.flood_risk === "High"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : area.flood_risk === "Moderate"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-emerald-50 text-emerald-800 border-emerald-200"
                      }`}
                    >
                      <Droplets className="w-3 h-3" />
                      {area.flood_risk}
                    </span>
                  </td>
                  <td className="py-3 text-slate-600">{area.valid_doc_types.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Collapsible Supply & Verification Model */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">Supply &amp; Trust Architecture</h2>
          <div className="space-y-2">
            {SUPPLY_PILLARS.map((pillar, idx) => {
              const open = openPillar === idx;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenPillar(open ? null : idx)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
                  >
                    <span>{pillar.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        open ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <div className="accordion-panel" data-open={open}>
                    <div className="accordion-inner">
                      <p className="px-4 pb-3.5 pt-1 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                        {pillar.detail}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">
            ZeroAgent Organizational Enforcement Policy
          </h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
            {POLICY_RULES.map((rule) => (
              <div key={rule.code} className="pb-2.5 border-b border-slate-100 last:border-0 last:pb-0">
                <div className="font-mono font-bold text-[#0b4f3a]">{rule.code}</div>
                <p className="text-slate-600 mt-0.5 leading-relaxed">{rule.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
