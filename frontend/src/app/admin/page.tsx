"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, CheckCircle2, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import { adminBanSeller, adminClearSeller, fetchAdminFraudQueue } from "@/lib/api";
import type { AdminFraudQueuePayload } from "@/lib/types";

export default function AdminFraudModerationPage() {
  const [adminKey, setAdminKey] = useState("");
  const [queue, setQueue] = useState<AdminFraudQueuePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [banReasons, setBanReasons] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  const loadQueue = async (keyToUse = adminKey) => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminFraudQueue(keyToUse.trim());
      setQueue(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load fraud queue");
      setQueue(null);
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    loadQueue(adminKey);
  };

  const handleBan = async (sellerId: string, listingId?: string) => {
    const reason = (
      banReasons[sellerId] || "Confirmed impersonation / buyer fraud report violation"
    ).trim();
    setNotice("");
    try {
      const res = await adminBanSeller(adminKey.trim(), sellerId, reason, listingId);
      setNotice(
        `Seller ${res.seller.full_name} permanently banned & blacklisted (${res.blacklist_count} blocked signals stored).`
      );
      await loadQueue(adminKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not ban seller");
    }
  };

  const handleClear = async (sellerId: string) => {
    setNotice("");
    try {
      await adminClearSeller(adminKey.trim(), sellerId);
      setNotice(`Suspension cleared for seller ${sellerId}.`);
      await loadQueue(adminKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore seller");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b4f3a]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Buyer Marketplace
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-3 py-1 text-[11px] font-semibold">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
          ZeroAgent Anti-Fraud Moderation
        </span>
      </div>

      {!queue ? (
        <form
          onSubmit={handleUnlock}
          className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0b4f3a]" />
              Moderator Console Access
            </h1>
            <p className="text-xs text-slate-500">
              Enter your <code>ADMIN_SECRET</code> key to review buyer fraud reports and manage permanent blacklists.
            </p>
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}
          <input
            type="password"
            required
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Moderator secret key (local default: zeroagent-admin-demo-key)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0b4f3a] hover:bg-[#083d2d] text-white py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Open Fraud Moderation Queue"}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Buyer Fraud Reports</div>
              <div className="text-2xl font-bold text-slate-900">{queue.reports.length}</div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="text-xs text-amber-900">Flagged / Quarantined Listings</div>
              <div className="text-2xl font-bold text-slate-900">{queue.flagged_listings.length}</div>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-xs text-red-900">Permanent Blacklist Signals</div>
              <div className="text-2xl font-bold text-red-800">{queue.blacklist_count}</div>
            </div>
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Buyer Reports & Ban Controls */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Recent Buyer Fraud Reports</h2>
            {queue.reports.length === 0 ? (
              <p className="text-xs text-slate-500">No buyer fraud reports logged yet.</p>
            ) : (
              <div className="space-y-3">
                {queue.reports.map((r) => {
                  const seller = queue.sellers[r.seller_id];
                  const isBanned = seller?.account_status === "banned_fraud";
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="font-mono font-bold text-red-700">[{r.reason_code}]</span>{" "}
                          <strong className="text-slate-900">{r.listing_title}</strong>
                          <div className="text-slate-500">
                            Seller: <strong>{seller?.full_name || r.seller_id}</strong> (
                            {seller?.phone || "No phone"}) · Status:{" "}
                            <span className="font-semibold">{seller?.account_status || "unknown"}</span>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(r.created_at).toLocaleString("en-NG")}
                        </span>
                      </div>
                      <p className="text-slate-700 bg-slate-50 rounded-lg p-2.5">{r.details}</p>

                      {!isBanned ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={banReasons[r.seller_id] || ""}
                            onChange={(e) =>
                              setBanReasons((prev) => ({ ...prev, [r.seller_id]: e.target.value }))
                            }
                            placeholder="Ban reason (or leave default)..."
                            className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleBan(r.seller_id, r.listing_id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Ban &amp; Blacklist Forever
                          </button>
                          {seller?.account_status === "suspended_review" && (
                            <button
                              type="button"
                              onClick={() => handleClear(r.seller_id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              Clear Flag
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-800">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Permanently Blacklisted — Email, Phone, Bank/ID &amp; Photos Blocked
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
