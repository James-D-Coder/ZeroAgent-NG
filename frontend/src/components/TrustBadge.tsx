import { CheckCircle2, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { VerificationTier } from "@/lib/types";

export function TrustBadge({
  tier,
  score,
  overlay = false,
}: {
  tier: VerificationTier;
  score: number;
  overlay?: boolean;
}) {
  const map: Record<
    VerificationTier,
    { label: string; inlineClass: string; dotClass: string; icon: typeof ShieldCheck }
  > = {
    "Registry & Physically Verified": {
      label: "Registry Verified",
      inlineClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      dotClass: "text-emerald-600",
      icon: CheckCircle2,
    },
    "AI Pre-Screened": {
      label: "AI Pre-Screened",
      inlineClass: "bg-slate-100 text-slate-800 border-slate-200",
      dotClass: "text-[#0b4f3a]",
      icon: ShieldCheck,
    },
    "Needs Manual Review": {
      label: "Needs Review",
      inlineClass: "bg-amber-50 text-amber-800 border-amber-200",
      dotClass: "text-amber-600",
      icon: ShieldQuestion,
    },
    "High Scam Risk — Quarantined": {
      label: "Blocked Scam",
      inlineClass: "bg-red-50 text-red-800 border-red-200",
      dotClass: "text-red-600",
      icon: ShieldAlert,
    },
  };

  const cfg = map[tier];
  const Icon = cfg.icon;

  if (overlay) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200/90 px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-sm">
        <Icon className={`w-3.5 h-3.5 shrink-0 ${cfg.dotClass}`} />
        <span>
          {cfg.label} · {score}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.inlineClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>
        {cfg.label} · {score}/100
      </span>
    </span>
  );
}
