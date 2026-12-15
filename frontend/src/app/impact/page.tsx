"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Droplets, MapPin, ShieldCheck, Users, Wallet } from "lucide-react";
import { fetchBenchmarks, formatNaira } from "@/lib/api";
import type { BenchmarksPayload } from "@/lib/types";

export default function ImpactPage() {
  const [data, setData] = useState<BenchmarksPayload | null>(null);
  const [stateFilter, setStateFilter] = useState("All");

  useEffect(() => {
    fetchBenchmarks().then(setData).catch(() => null);
  }, []);

  const filteredAreas = (data?.areas || []).filter(
    (a) => stateFilter === "All" || a.state === stateFilter
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-8">
      <section className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          <MapPin className="w-3.5 h-3.5" />
          Cross River • Lagos • Nigeria Scalability Model
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          How ZeroAgent NG Solves Shelter Affordability &amp; Landlord Supply
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Cutting shelter cost doesn&apos;t rely on forcing landlords into charity. ZeroAgent eliminates
          15%–25% middleman taxes, unlocks idle scrap buildings via Rent-to-Fix offsets, and gives
          landlords faster cash liquidity with AI-verified trust.
        </p>
      </section>

      {/* 4 Supply & Economic Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Wallet,
            title: "1. Instant 15–25% Fee Elimination",
            desc: "Removing 10% agency + 10% legal + inspection fees cuts move-in cash immediately without cutting the landlord's rent.",
          },
          {
            icon: Users,
            title: "2. Verification Scouts (Flat Bounty)",
            desc: "Instead of commission agents inflating rent, local youth/NYSC scouts earn a flat micro-fee strictly to snap live GPS photos & capture IDs.",
          },
          {
            icon: ShieldCheck,
            title: "3. Scrap & Rent-to-Fix Unlocks",
            desc: "Abandoned/uncompleted homes list at scrap prices; AI estimates repair costs and drafts a receipt-backed rent-offset agreement.",
          },
          {
            icon: CheckCircle2,
            title: "4. 2-Tier Honest Verification",
            desc: "Tier 1 AI audits NIN/Deed/Survey consistency, wall dispute warnings, and bait pricing. Tier 2 connects to State Lands Registry charting.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">{card.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Localized Benchmark Table */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Live Cross River &amp; Lagos Neighborhood Price &amp; Flood Benchmarks
            </h2>
            <p className="text-xs text-slate-500">
              Powering ZeroAgent&apos;s anomaly detection and distress-deal verification engine.
            </p>
          </div>
          <div className="flex gap-1.5">
            {["All", "Cross River", "Lagos", "FCT Abuja", "Rivers"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStateFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  stateFilter === st
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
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
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-4">State / Axis</th>
                <th className="py-2.5 pr-4">Self-Con Rent/Yr</th>
                <th className="py-2.5 pr-4">2-Bed Rent/Yr</th>
                <th className="py-2.5 pr-4">Plot of Land</th>
                <th className="py-2.5 pr-4">Agent Fee Cut</th>
                <th className="py-2.5 pr-4">Flood Risk</th>
                <th className="py-2.5">Accepted Title Docs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAreas.map((area) => (
                <tr key={`${area.state}-${area.neighborhood}`} className="hover:bg-slate-50">
                  <td className="py-3 pr-4">
                    <div className="font-bold text-slate-900">{area.neighborhood}</div>
                    <div className="text-slate-500">
                      {area.lga}, {area.state}
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {formatNaira(area.rent_selfcon_range[0])} – {formatNaira(area.rent_selfcon_range[1])}
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {formatNaira(area.rent_2bed_range[0])} – {formatNaira(area.rent_2bed_range[1])}
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {formatNaira(area.land_plot_range[0])} – {formatNaira(area.land_plot_range[1])}
                  </td>
                  <td className="py-3 pr-4 font-bold text-emerald-700">
                    {Math.round(area.typical_agent_legal_pct * 100)}% Saved
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                        area.flood_risk === "High"
                          ? "bg-red-50 text-red-700"
                          : area.flood_risk === "Moderate"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-emerald-50 text-emerald-800"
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
    </div>
  );
}
