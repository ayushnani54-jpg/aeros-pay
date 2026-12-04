"use client";

import { useState } from "react";
import {
  runBanPurgeNowAction,
  setReferralBonusPolicyAction,
  setSignupBonusPolicyAction,
} from "@/actions/government-v6";

export function GovV63Controls({
  signupBonusAmount,
  signupBonusMaxUsers,
  signupBonusAwardedCount,
  referralBonusEnabled = true,
  referralBonusAmount = 100,
}: {
  signupBonusAmount: number;
  signupBonusMaxUsers: number;
  signupBonusAwardedCount: number;
  referralBonusEnabled?: boolean;
  referralBonusAmount?: number;
}) {
  const [amount, setAmount] = useState(String(signupBonusAmount));
  const [maxUsers, setMaxUsers] = useState(String(signupBonusMaxUsers));
  const [resetCount, setResetCount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bonusMsg, setBonusMsg] = useState<string | null>(null);
  const [bonusErr, setBonusErr] = useState<string | null>(null);

  const [purging, setPurging] = useState(false);
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);

  const [refEnabled, setRefEnabled] = useState(referralBonusEnabled);
  const [refAmount, setRefAmount] = useState(String(referralBonusAmount));
  const [refSaving, setRefSaving] = useState(false);
  const [refMsg, setRefMsg] = useState<string | null>(null);

  const handleSaveReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setRefSaving(true);
    setRefMsg(null);
    const fd = new FormData();
    fd.set("referralBonusEnabled", refEnabled ? "true" : "false");
    fd.set("referralBonusAmount", refAmount);
    const res = await setReferralBonusPolicyAction(null, fd);
    setRefSaving(false);
    setRefMsg(res.ok ? (res.message ?? "Saved.") : res.error);
  };

  const handleSaveBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBonusMsg(null);
    setBonusErr(null);

    const fd = new FormData();
    fd.set("signupBonusAmount", amount);
    fd.set("signupBonusMaxUsers", maxUsers);
    fd.set("resetAwardedCount", resetCount ? "true" : "false");

    const res = await setSignupBonusPolicyAction(null, fd);
    setSaving(false);
    if (res.ok) {
      setBonusMsg(res.message ?? "Saved.");
      setResetCount(false);
    } else {
      setBonusErr(res.error);
    }
  };

  const handleBanPurge = async () => {
    setPurging(true);
    setPurgeMsg(null);
    const res = await runBanPurgeNowAction();
    setPurging(false);
    setPurgeMsg(res.ok ? (res.message ?? "Done.") : res.error);
  };

  return (
    <section className="card p-5 space-y-5">
      <div className="border-b border-border pb-3">
        <h2 className="font-semibold text-base">V6.3 Growth Cap &amp; Banned Account Purge</h2>
        <p className="text-xs text-muted mt-0.5">
          Configure how many new citizens receive a welcome Aeros allocation (from Treasury) and manually trigger the 24-hour banned account sweep &amp; purge.
        </p>
      </div>

      <form onSubmit={handleSaveBonus} className="grid gap-4 sm:grid-cols-3 items-end">
        <div>
          <label className="block text-xs font-semibold uppercase text-muted mb-1">
            Signup Bonus (Aeros)
          </label>
          <input
            type="number"
            min={0}
            max={100000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input text-sm font-mono"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-muted mb-1">
            Max Bonus Users (Awarded: {signupBonusAwardedCount})
          </label>
          <input
            type="number"
            min={0}
            max={100000}
            value={maxUsers}
            onChange={(e) => setMaxUsers(e.target.value)}
            className="input text-sm font-mono"
            required
          />
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={resetCount}
              onChange={(e) => setResetCount(e.target.checked)}
            />
            Reset awarded counter to 0
          </label>
          <button type="submit" disabled={saving} className="btn btn-primary w-full text-xs">
            {saving ? "Saving…" : "Save Signup Bonus Policy"}
          </button>
        </div>
      </form>
      {bonusMsg && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{bonusMsg}</p>}
      {bonusErr && <p className="text-xs font-medium text-danger">{bonusErr}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div>
          <p className="text-xs font-semibold text-foreground">24-Hour Banned Account Purge</p>
          <p className="text-xs text-muted">
            Sweeps remaining balances of banned accounts (and their companies) to Treasury and permanently removes their records after 24h.
          </p>
        </div>
        <button
          type="button"
          disabled={purging}
          onClick={() => void handleBanPurge()}
          className="btn btn-secondary text-xs"
        >
          {purging ? "Purging…" : "Run 24h Ban Purge Now"}
        </button>
      </div>
      {purgeMsg && <p className="text-xs font-medium text-foreground">{purgeMsg}</p>}

      <form onSubmit={handleSaveReferral} className="grid gap-4 sm:grid-cols-3 items-end border-t border-border pt-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-muted mb-1">
            Invite Referral Bonus (Aeros)
          </label>
          <input
            type="number"
            min={0}
            max={10000}
            value={refAmount}
            onChange={(e) => setRefAmount(e.target.value)}
            className="input text-sm font-mono"
            required
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pb-2">
          <input
            type="checkbox"
            checked={refEnabled}
            onChange={(e) => setRefEnabled(e.target.checked)}
          />
          Enable Invitation Link Bonus
        </label>
        <button type="submit" disabled={refSaving} className="btn btn-primary text-xs">
          {refSaving ? "Saving…" : "Save Referral Policy"}
        </button>
      </form>
      {refMsg && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{refMsg}</p>}
    </section>
  );
}
