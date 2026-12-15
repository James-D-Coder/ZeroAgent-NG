"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Home, PlusCircle, ShieldCheck, Sparkles } from "lucide-react";
import { fetchHealth } from "@/lib/api";
import type { HealthPayload } from "@/lib/types";

export function Navbar() {
  const pathname = usePathname();
  const [health, setHealth] = useState<HealthPayload | null>(null);

  useEffect(() => {
    fetchHealth().then(setHealth);
  }, []);

  const navLinks = [
    { href: "/", label: "Explore Deals", icon: Home },
    { href: "/list-property", label: "Landlord Upload", icon: PlusCircle },
    { href: "/impact", label: "CRS & Lagos Data", icon: BarChart3 },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-emerald-800 text-white flex items-center justify-center shadow-sm group-hover:bg-emerald-700 transition">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900 leading-none">
                ZeroAgent <span className="text-emerald-700">NG</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                AI-Verified Direct Housing &amp; Land
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                    active
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
                health?.gemini_configured
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-slate-100 text-slate-700 border-slate-200"
              }`}
              title="Backend AI status"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              {health
                ? health.gemini_configured
                  ? "Gemini Vision Active"
                  : "Smart Audit Mode"
                : "PWA Offline Ready"}
            </span>
            <Link
              href="/list-property"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>List Direct</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Bottom App Bar (PWA Native Feel) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur flex justify-around py-2 px-2">
        {navLinks.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-semibold ${
                active ? "text-emerald-800" : "text-slate-500"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "text-emerald-700" : "text-slate-400"}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
