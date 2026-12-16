"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import { ListingDetailModal } from "@/components/ListingDetailModal";
import { fetchListings, smartSearchListings } from "@/lib/api";
import type { DealType, Listing } from "@/lib/types";

const QUICK_SEARCHES = [
  "UNICAL self-con under 250k",
  "Akpabuyo or Epe land",
  "Calabar Rent-to-Fix",
];

export default function HomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offlineCacheNotice, setOfflineCacheNotice] = useState(false);

  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("All");
  const [dealFilter, setDealFilter] = useState<"all" | DealType>(() => {
    if (typeof window !== "undefined") {
      const d = new URLSearchParams(window.location.search).get("deal") as DealType | null;
      if (d) return d;
    }
    return "all";
  });
  const [showQuarantined, setShowQuarantined] = useState(false);
  const [language, setLanguage] = useState<"en" | "pidgin">("en");
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const [aiIntent, setAiIntent] = useState("");
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Listen to Navbar deal navigation & browser history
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

    window.addEventListener("popstate", syncDealFromUrl);
    window.addEventListener("zeroagent:deal-change", onDealChange);
    return () => {
      window.removeEventListener("popstate", syncDealFromUrl);
      window.removeEventListener("zeroagent:deal-change", onDealChange);
    };
  }, []);

  // Async fetch inside effect (all setState calls happen inside awaited continuations)
  useEffect(() => {
    let active = true;
    fetchListings({
      include_quarantined: showQuarantined,
      include_unavailable: false,
      state: stateFilter,
      deal_type: dealFilter,
    })
      .then(({ listings: items, fromOfflineCache }) => {
        if (!active) return;
        setListings(items);
        setOfflineCacheNotice(fromOfflineCache);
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

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Calm Buyer & Tenant Search Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-7 space-y-4">
          <div className="max-w-2xl space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Verified homes and land, direct from owners.
            </h1>
            <p className="text-sm text-slate-500">
              Browse available properties with zero agent fees across Cross River, Lagos &amp; Nigeria.
            </p>
          </div>

          {/* Unified Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSmartSearch();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm focus-within:border-[#0b4f3a] focus-within:ring-2 focus-within:ring-[#0b4f3a]/10 transition max-w-4xl"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search in English or Pidgin (e.g. 'self-con near UNICAL under 250k')..."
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
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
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
              <option value="Cross River">Cross River</option>
              <option value="Lagos">Lagos</option>
            </select>

            <button
              type="submit"
              className="rounded-xl bg-[#0b4f3a] hover:bg-[#083d2d] text-white font-semibold px-5 py-2.5 text-sm transition cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {/* Compact Quick Filters + Collapsible Verification Explainer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Popular:</span>
              {QUICK_SEARCHES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setQuery(chip);
                    handleSmartSearch(chip);
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-full px-3 py-1 transition cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHowItWorksOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#0b4f3a]" />
              <span>How verification works</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  howItWorksOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          {/* Smooth Collapsible Details */}
          <div className="accordion-panel" data-open={howItWorksOpen}>
            <div className="accordion-inner">
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <div>
                  <div className="font-semibold text-slate-900 mb-0.5">1. Owner &amp; Doc Match</div>
                  AI cross-checks landlord NIN against Deed, Survey Plan, or utility bills before publishing.
                </div>
                <div>
                  <div className="font-semibold text-slate-900 mb-0.5">2. Scam &amp; Price Shield</div>
                  Flags recycled screenshots, wall dispute markings, and suspicious bait prices automatically.
                </div>
                <div>
                  <div className="font-semibold text-slate-900 mb-0.5">3. Zero Inspection Fees</div>
                  Inspect physically for free and generate a direct English/Pidgin memorandum before paying.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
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
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                dealFilter === opt.value
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Single Slim Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{listings.length}</span>{" "}
            {dealFilter === "all" ? "available properties" : "matching available properties"}
            {aiIntent && <span className="ml-2 text-xs text-slate-500">— {aiIntent}</span>}
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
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
          <div className="rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-xs text-slate-600">
            Viewing cached listings from offline PWA storage.
          </div>
        )}

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse"
              >
                <div className="h-48 bg-slate-200" />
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
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
            <SlidersHorizontal className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              No available listings match those filters right now.
            </p>
            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStateFilter("All");
                  setDealFilter("all");
                  window.history.pushState({}, "", "/");
                  window.dispatchEvent(new CustomEvent("zeroagent:deal-change", { detail: "all" }));
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Reset Filters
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((item, idx) => (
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
