"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Building2, Download, Home, LogOut, ShieldCheck } from "lucide-react";
import { clearBuyerSession, fetchHealth, getStoredBuyerProfile } from "@/lib/api";
import type { BuyerProfile, DealType, HealthPayload } from "@/lib/types";

const CATEGORY_LINKS: Array<{ label: string; deal: "all" | DealType }> = [
  { label: "All", deal: "all" },
  { label: "Rent", deal: "rent" },
  { label: "Buy Land", deal: "buy_land" },
  { label: "Rent-to-Fix", deal: "rent_to_fix" },
  { label: "Buy House", deal: "buy_house" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [activeDeal, setActiveDeal] = useState<"all" | DealType>(() => {
    if (typeof window !== "undefined") {
      const d = new URLSearchParams(window.location.search).get("deal") as DealType | null;
      if (d) return d;
    }
    return "all";
  });
  const [canInstall, setCanInstall] = useState(false);
  const [buyer, setBuyer] = useState<BuyerProfile | null>(null);

  useEffect(() => {
    fetchHealth().then(setHealth);
    Promise.resolve().then(() => {
      setBuyer(getStoredBuyerProfile());
    });

    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const d = params.get("deal") as DealType | null;
      setActiveDeal(d || "all");
    };

    const onDealSync = (e: Event) => {
      const detail = (e as CustomEvent<"all" | DealType>).detail;
      if (detail) setActiveDeal(detail);
    };

    const onInstallState = (e: Event) => {
      setCanInstall(Boolean((e as CustomEvent<boolean>).detail));
    };

    const onBuyerAuth = () => {
      setBuyer(getStoredBuyerProfile());
    };

    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("zeroagent:deal-change", onDealSync);
    window.addEventListener("zeroagent:install-state", onInstallState);
    window.addEventListener("zeroagent:buyer-auth-change", onBuyerAuth);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("zeroagent:deal-change", onDealSync);
      window.removeEventListener("zeroagent:install-state", onInstallState);
      window.removeEventListener("zeroagent:buyer-auth-change", onBuyerAuth);
    };
  }, []);

  const handleDealNav = (deal: "all" | DealType) => {
    setActiveDeal(deal);
    const targetUrl = deal === "all" ? "/" : `/?deal=${deal}`;
    if (pathname === "/") {
      window.history.pushState({}, "", targetUrl);
      window.dispatchEvent(new CustomEvent("zeroagent:deal-change", { detail: deal }));
    } else {
      router.push(targetUrl);
    }
  };

  const isLandlordRoute = pathname === "/landlord" || pathname === "/list-property";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            href="/"
            onClick={() => handleDealNav("all")}
            className="flex items-center gap-2.5 shrink-0 group"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0b4f3a] text-white flex items-center justify-center transition group-hover:bg-[#083d2d]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="text-[17px] font-bold tracking-tight text-slate-900">
              ZeroAgent <span className="text-[#0b4f3a]">NG</span>
            </span>
          </Link>

          {/* Buyer / Tenant Real-Estate Taxonomy */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary">
            {CATEGORY_LINKS.map((item) => {
              const isCurrent = pathname === "/" && activeDeal === item.deal;
              return (
                <button
                  key={item.deal}
                  type="button"
                  onClick={() => handleDealNav(item.deal)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    isCurrent
                      ? "bg-slate-100 text-slate-900 font-semibold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <span className="h-4 w-px bg-slate-200 mx-1.5" />
            <Link
              href="/impact"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                pathname === "/impact"
                  ? "bg-slate-100 text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              Market Index
            </Link>
          </nav>

          {/* Right Utilities & Dedicated Landlord Portal */}
          <div className="flex items-center gap-2.5">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 px-2"
              title={
                health?.gemini_configured
                  ? "Gemini Multimodal Verification Live"
                  : "Audit Engine Ready"
              }
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  health?.gemini_configured
                    ? "bg-emerald-500"
                    : health
                    ? "bg-amber-500"
                    : "bg-slate-300"
                }`}
              />
              {health?.gemini_configured ? "Gemini Live" : health ? "Audit Ready" : "Offline"}
            </span>

            {canInstall && (
              <button
                type="button"
                onClick={() => window.__zeroagentPromptInstall?.()}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}

            {buyer && (
              <div className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-[#0b4f3a]">
                <span className="truncate max-w-[120px]">{buyer.full_name.split(" ")[0]}</span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.google?.accounts?.id?.disableAutoSelect?.();
                    } catch {
                      // Ignore
                    }
                    clearBuyerSession();
                  }}
                  title="Sign out buyer session"
                  className="text-emerald-700 hover:text-red-700 cursor-pointer"
                  aria-label="Sign out buyer"
                >
                  <LogOut className="w-3 h-3" />
                </button>
              </div>
            )}

            <Link
              href="/landlord"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                isLandlordRoute
                  ? "bg-slate-900 text-white"
                  : "bg-[#0b4f3a] hover:bg-[#083d2d] text-white"
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Landlord Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Bottom App Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur flex justify-around py-2 px-2">
        <Link
          href="/"
          onClick={() => handleDealNav("all")}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
            pathname === "/" ? "text-[#0b4f3a]" : "text-slate-500"
          }`}
        >
          <Home className="w-5 h-5" />
          Buyers
        </Link>
        <Link
          href="/landlord"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
            isLandlordRoute ? "text-[#0b4f3a]" : "text-slate-500"
          }`}
        >
          <Building2 className="w-5 h-5" />
          Landlord
        </Link>
        <Link
          href="/impact"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
            pathname === "/impact" ? "text-[#0b4f3a]" : "text-slate-500"
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          Index
        </Link>
      </nav>
    </>
  );
}
