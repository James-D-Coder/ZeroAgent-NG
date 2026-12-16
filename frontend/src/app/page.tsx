"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  Heart,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import { ListingDetailModal } from "@/components/ListingDetailModal";
import { fetchBenchmarks, fetchListings, formatNaira, smartSearchListings } from "@/lib/api";
import type { BenchmarksPayload, DealType, Listing } from "@/lib/types";

const QUICK_SEARCHES = [
  "UNICAL self-con under 250k",
  "Akpabuyo or Epe land",
  "Calabar Rent-to-Fix",
];

const SAVED_KEY = "zeroagent_saved_ids_v1";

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
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]") as string[];
    } catch {
      return [];
    }
  });
  const [language, setLanguage] = useState<"en" | "pidgin">("en");
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const [aiIntent, setAiIntent] = useState("");
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const syncDealFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const d = params.get("deal") as DealType | null;
      setDealFilter(d || "all");
    };
    const onDealChange = (e: Event) => {
      const detail = (e as CustomEvent<"all" | DealType>).detail;
      if (detail) setDealFilter(detail);
    };
    const syncSaved = () => {
      try {
        setSavedIds(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]") as string[]);
      } catch {
        setSavedIds([]);
      }
    };

    window.addEventListener("popstate", syncDealFromUrl);
    window.addEventListener("zeroagent:deal-change", onDealChange);
    window.addEventListener("zeroagent:saved-change", syncSaved);
    return () => {
      window.removeEventListener("popstate", syncDealFromUrl);
      window.removeEventListener("zeroagent:deal-change", onDealChange);
      window.removeEventListener("zeroagent:saved-change", syncSaved);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchListings({
        include_quarantined: showQuarantined,
        include_unavailable: false,
        state: stateFilter,
        deal_type: dealFilter,
      }),
      fetchBenchmarks().catch(() => null),
    ])
      .then(([{ listings: items, fromOfflineCache }, bm]) => {
        if (!active) return;
        setListings(items);
        setOfflineCacheNotice(fromOfflineCache);
        if (bm) setBenchmarks(bm);
        setAiIntent("");
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load listings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showQuarantined, stateFilter, dealFilter, reloadNonce]);

  const handleSmartSearch = async (customQuery?: string) => {
    const q = (customQuery ?? query).trim();
    if (!q) {
      setLoading(true);
      setReloadNonce((n) => n + 1);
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
      setError("Could not reach ZeroAgent AI search right now.");
    } finally {
      setLoading(false);
    }
  };

  const displayedListings = savedOnly
    ? listings.filter((item) => savedIds.includes(item.id))
    : listings;

  // Dynamic states: only states that actually have available public listings appear
  const dynamicStates = Array.from(
    new Set(
      (benchmarks?.impact.available_states && benchmarks.impact.available_states.length > 0
        ? benchmarks.impact.available_states
        : listings.map((item) => item.state)
      ).filter(Boolean)
    )
  ).sort();

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Rich Compact Editorial Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#042b20] via-[#0b4f3a] to-[#0e3f30] text-white pb-14 pt-8 sm:pt-10">
        {/* Subtle ambient glow */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              Direct Owner Network · Cross River, Lagos &amp; Nigeria
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.15]">
              Verified Homes &amp; Land.{" "}
              <span className="text-amber-300">Zero Agent Fees.</span>
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/85 max-w-xl">
              Rent directly, unlock cheap Rent-to-Fix deals, or buy surveyed land without paying
              15%–25% middleman markups.
            </p>

            {/* Elevated Search Pill */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSmartSearch();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center rounded-2xl bg-white p-1.5 shadow-xl max-w-2xl"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Try 'UNICAL self-con under 250k' or Pidgin..."
                  className="w-full bg-transparent px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setLoading(true);
                      setReloadNonce((n) => n + 1);
                    }}
                    className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="hidden sm:block h-6 w-px bg-slate-200 mx-1" />

              <select
                value={stateFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStateFilter(e.target.value);
                }}
                aria-label="Select State"
                className="bg-transparent px-3 py-2.5 text-sm font-medium text-slate-700 focus:outline-none cursor-pointer border-t sm:border-t-0 border-slate-100"
              >
                <option value="All">All States</option>
                {dynamicStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2.5 text-sm transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                Find Deals
              </button>
            </form>

            {/* Quick Search Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {QUICK_SEARCHES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setQuery(chip);
                    handleSmartSearch(chip);
                  }}
                  className="text-xs font-medium text-emerald-50 bg-white/10 hover:bg-white/20 border border-white/15 rounded-full px-3 py-1 transition cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Frosted Glass Trust Showcase */}
          <div className="lg:col-span-5 hidden lg:block">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 shadow-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  ZeroAgent Trust Shield
                </span>
                <span className="text-[11px] font-medium text-emerald-100 bg-white/10 px-2.5 py-0.5 rounded-full">
                  0% Inspection Fee
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-emerald-200/80">Typical Agent Markup</div>
                  <div className="text-base font-bold line-through text-white/60 mt-0.5">
                    15% – 25%
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-400/15 border border-emerald-300/25 p-3">
                  <div className="text-emerald-200">ZeroAgent Fee</div>
                  <div className="text-base font-bold text-amber-300 mt-0.5">₦0 Forever</div>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-emerald-50/90">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Owner NIN cross-checked against Survey, Deed, or Utility bill</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>AI scans photos for watermarks &amp; wall dispute warnings</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Instant English + Pidgin agreement draft before paying</span>
                </li>
              </ul>

              <button
                type="button"
                onClick={() => setHowItWorksOpen((v) => !v)}
                className="w-full pt-2 border-t border-white/10 flex items-center justify-between text-xs font-medium text-emerald-100 hover:text-white cursor-pointer"
              >
                <span>See 2-tier verification breakdown</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    howItWorksOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Elevated Impact Strip */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 -mt-7">
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Agent Fees Saved
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0b4f3a] mt-0.5">
              {benchmarks ? formatNaira(benchmarks.impact.total_agent_fees_saved_ngn) : "₦654,500"}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Verified Direct Deals
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {benchmarks ? benchmarks.impact.verified_or_prescreened_count : listings.length} Available
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Scam Traps Blocked
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-red-700 mt-0.5">
              {benchmarks ? benchmarks.impact.scams_quarantined_count : 1} Quarantined
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Locations
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {dynamicStates.length || 2} {dynamicStates.length === 1 ? "State" : "States"} Live
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Verification Details */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-3">
        <div className="accordion-panel" data-open={howItWorksOpen}>
          <div className="accordion-inner">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs">
              <div>
                <div className="font-bold text-slate-900 mb-0.5">Tier 1 · AI Pre-Screened</div>
                Gemini Vision &amp; OCR check seller ID vs. title docs, wall dispute signs, and area price anomalies.
              </div>
              <div>
                <div className="font-bold text-slate-900 mb-0.5">Tier 2 · Registry Verified</div>
                Survey Plan coordinates and C of O records confirmed free of government acquisition or disputes.
              </div>
              <div>
                <div className="font-bold text-slate-900 mb-0.5">Buyer Protection</div>
                Never pay inspection fees. Always inspect physically and draft a ZeroAgent Memorandum before paying.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Listings Section */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-5">
        {/* Mobile Category Tabs */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { value: "all", label: "All" },
            { value: "rent", label: "Rent" },
            { value: "buy_land", label: "Buy Land" },
            { value: "rent_to_fix", label: "Rent-to-Fix" },
            { value: "buy_house", label: "Buy House" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setLoading(true);
                setDealFilter(opt.value as "all" | DealType);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                dealFilter === opt.value
                  ? "bg-[#0b4f3a] text-white"
                  : "bg-white border border-slate-200 text-slate-600"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Clean Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-600">
            <span className="font-bold text-slate-900">{displayedListings.length}</span>{" "}
            {savedOnly
              ? "saved properties"
              : dealFilter === "all"
              ? "available properties"
              : "matching available properties"}
            {aiIntent && <span className="ml-2 text-xs text-[#0b4f3a] font-medium">— {aiIntent}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                savedOnly
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-white border-slate-200 text-slate-600 hover:text-slate-900"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${savedOnly ? "fill-red-500 text-red-500" : ""}`} />
              <span>Saved ({savedIds.length})</span>
            </button>

            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  language === "en" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("pidgin")}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  language === "pidgin"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pidgin
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showQuarantined}
                onChange={(e) => {
                  setLoading(true);
                  setShowQuarantined(e.target.checked);
                }}
                className="rounded border-slate-300 text-red-700 focus:ring-red-600"
              />
              <span>Blocked scams</span>
            </label>
          </div>
        </div>

        {offlineCacheNotice && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
            Showing cached listings from offline PWA storage.
          </div>
        )}

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse"
              >
                <div className="h-52 bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-5 w-1/2 bg-slate-200 rounded" />
                  <div className="h-4 w-3/4 bg-slate-200 rounded" />
                  <div className="h-3 w-2/3 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              className="rounded-lg bg-[#0b4f3a] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        ) : displayedListings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
            <SlidersHorizontal className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              {savedOnly
                ? "You haven't bookmarked any properties yet. Tap the heart icon on any card to save it."
                : "No available listings match those filters right now."}
            </p>
            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSavedOnly(false);
                  setStateFilter("All");
                  setDealFilter("all");
                  window.history.pushState({}, "", "/");
                  window.dispatchEvent(new CustomEvent("zeroagent:deal-change", { detail: "all" }));
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Show All Properties
              </button>
              <Link
                href="/landlord"
                className="rounded-lg bg-[#0b4f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Landlord Portal
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedListings.map((item, idx) => (
              <ListingCard
                key={item.id}
                listing={item}
                language={language}
                index={idx}
                onSelect={setSelectedListing}
              />
            ))}
          </div>
        )}
      </div>

      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          language={language}
          onClose={() => setSelectedListing(null)}
        />
      )}
    </div>
  );
}
