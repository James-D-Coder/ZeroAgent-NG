import { ShieldAlert, ShieldCheck, ShieldQuestion, Verified } from "lucide-react";
import type { VerificationTier } from "@/lib/types";

export function TrustBadge({
  tier,
  score,
  compact = false,
}: {
  tier: VerificationTier;
  score: number;
  compact?: boolean;
}) {
  const styles: Record<
    VerificationTier,
    { bg: string; text: string; border: string; icon: typeof ShieldCheck }
  > = {
    "Registry & Physically Verified": {
      bg: "bg-emerald-50",
      text: "text-emerald-800",
      border: "border-emerald-300",
      icon: Verified,
    },
    "AI Pre-Screened": {
      bg: "bg-teal-50",
      text: "text-teal-800",
      border: "border-teal-300",
      icon: ShieldCheck,
    },
    "Needs Manual Review": {
      bg: "bg-amber-50",
      text: "text-amber-800",
      border: "border-amber-300",
      icon: ShieldQuestion,
    },
    "High Scam Risk — Quarantined": {
      bg: "bg-red-50",
      text: "text-red-800",
      border: "border-red-300",
      icon: ShieldAlert,
    },
  };

  const cfg = styles[tier];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? `${score}/100` : `${tier} • ${score}/100`}</span>
    </span>
  );
}
