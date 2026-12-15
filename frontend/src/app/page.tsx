"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  Building2,
  Hammer,
  Map as MapIcon,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import { ListingDetailModal } from "@/components/ListingDetailModal";
import { fetchBenchmarks, fetchListings, formatNaira, smartSearchListings } from "@/lib/api";
import type { BenchmarksPayload, DealType, Listing } from "@/lib/types";

const QUICK_PROMPTS = [
  "Cheap self-con near UNICAL under 250k",
  "Verified land in Akpabuyo or Epe under 1.5M",
  "Scrap house for Rent-to-Fix in Calabar",
  "Zero-agent 2-bedroom flat in Ikorodu",
];

export default function HomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarksPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offlineCacheNotice, setOfflineCacheNotice] = useState(false);

  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("All");
  const [dealFilter, setDealFilter] = useState<"all" | DealType>("all");
  const [showQuarantined, setShowQuarantined] = useState(false);
  const [aiIntent, setAiIntent] = useState("");
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [{ listings: items, fromOfflineCache }, bm] = await Promise.all([
        fetchListings({
          include_quarantined: showQuarantined,
          state: stateFilter,
          deal_type: dealFilter,
        }),
        fetchBenchmarks().catch(() => null),
      ]);
      setListings(items);
      setOfflineCacheNotice(fromOfflineCache);
      if (bm) setBenchmarks(bm);
      setAiIntent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load listings");
    } finally {
      setLoading(false);
    }
  }, [showQuarantined, stateFilter, dealFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSmartSearch = async (customQuery?: string) => {
    const q = (customQuery ?? query).trim();
    if (!q) {
      loadData();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await smartSearchListings({
        query: q,
        state: stateFilter !== "All" ? stateFilter : undefined,
        deal_type: dealFilter !== "all" ? dealFilter : undefined,
        include_quarantined: showQuarantined,
      });
      setListings(res.results);
      setAiIntent(res.interpreted_intent);
    } catch {
      setError("AI search requires backend connection. Showing cached filter view.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white p-6 sm:p-8 shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-semibold text-emerald-100">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            Cross River • Lagos • Nationwide Nigeria PWA
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Zero Agent Fees. Zero Fake Inspection Traps.{" "}
            <span className="text-amber-300">AI-Verified Direct Shelter.</span>
          </h1>
          <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
            Connect directly with verified landlords and landowners for cheap rent, distress sales,
            scrap <strong>Rent-to-Fix</strong> homes, and surveyed land. Our Gemini AI audits documents,
            wall dispute signs, and local LGA prices before you ever inspect.
          </p>

          {/* Smart Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSmartSearch();
            }}
            className="flex flex-col sm:flex-row gap-2.5 pt-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask in English or Pidgin: e.g. 'cheap self-con near UNICAL under 250k'..."
                className="w-full rounded-xl bg-white text-slate-900 pl-10 pr-4 py-3 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-3 text-sm shadow transition cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              AI Match
            </button>
          </form>

          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  handleSmartSearch(chip);
                }}
                className="text-[11px] font-medium bg-white/10 hover:bg-white/20 text-emerald-50 border border-white/15 rounded-full px-3 py-1 transition cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Live Impact Metrics */}
      {benchmarks && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Agent Fees Eliminated</div>
              <div className="text-lg font-extrabold text-slate-900">
                {formatNaira(benchmarks.impact.total_agent_fees_saved_ngn)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Verified / Pre-Screened</div>
              <div className="text-lg font-extrabold text-slate-900">
                {benchmarks.impact.verified_or_prescreened_count} Direct Deals
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Scam Traps Blocked</div>
              <div className="text-lg font-extrabold text-slate-900">
                {benchmarks.impact.scams_quarantined_count} Quarantined
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <MapIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Active Benchmark Hubs</div>
              <div className="text-lg font-extrabold text-slate-900">
                {benchmarks.impact.states_covered.length} States (CRS + Lagos+)
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">State:</span>
          {["All", "Cross River", "Lagos"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStateFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                stateFilter === st
                  ? "bg-emerald-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}

          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-2 mr-1">
            Deal:
          </span>
          {[
            { value: "all", label: "All Types" },
            { value: "rent", label: "Zero-Agent Rent" },
            { value: "rent_to_fix", label: "Scrap / Rent-to-Fix" },
            { value: "buy_land", label: "Cheap Direct Land" },
            { value: "buy_house", label: "Direct House Sale" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDealFilter(opt.value as "all" | DealType)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dealFilter === opt.value
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showQuarantined}
            onChange={(e) => setShowQuarantined(e.target.checked)}
            className="rounded border-slate-300 text-red-600 focus:ring-red-500"
          />
          <span>Show AI-Blocked Scam Demos</span>
        </label>
      </section>

      {aiIntent && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <strong>AI Search Interpretation:</strong> {aiIntent}
          </span>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              loadData();
            }}
            className="font-bold text-emerald-800 hover:underline cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {offlineCacheNotice && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-900">
          Showing offline cached listings from your ZeroAgent PWA storage.
        </div>
      )}

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <p className="text-xs text-red-700">
            Make sure the FastAPI backend is running on port 8000.
          </p>
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <Hammer className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            No matching verified properties found for those filters.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStateFilter("All");
                setDealFilter("all");
              }}
              className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Clear Filters
            </button>
            <Link
              href="/list-property"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white"
            >
              Upload Direct Property
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.map((item) => (
            <ListingCard key={item.id} listing={item} onSelect={setSelectedListing} />
          ))}
        </div>
      )}

      {selectedListing && (
        <ListingDetailModal listing={selectedListing} onClose={() => setSelectedListing(null)} />
      )}
    </div>
  );
}
