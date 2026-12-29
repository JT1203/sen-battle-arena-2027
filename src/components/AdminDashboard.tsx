"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck,
  Search,
  Download,
  CheckCircle2,
  ArrowLeft,
  Lock,
  Undo2,
  RefreshCw,
  Trash2,
  Mail,
  Phone,
  ExternalLink,
  X,
  Users,
  Crosshair,
  Flame,
  QrCode,
  LogOut,
  FileSpreadsheet,
  Trophy,
  Sliders,
  Award,
} from "lucide-react";
import { QrScanner } from "@/components/QrScanner";
import { AdminTournamentControls } from "@/components/AdminTournamentControls";
import { GraphicsStudio } from "@/components/GraphicsStudio";
import {
  buildVerifyUrl,
  type EmailSendResult,
  type RegistrationRecord,
} from "@/lib/tickets";
import { formatIstTimestamp } from "@/lib/time";
import { SenLogo } from "@/components/SenLogo";

interface Stats {
  total: number;
  totalPlayers: number;
  checkedIn: number;
  pending: number;
  bgmiCount: number;
  bgmiCheckedIn: number;
  freefireCount: number;
  freefireCheckedIn: number;
}

type DashboardTab = "all" | "bgmi" | "freefire" | "scanner" | "leaderboard" | "studio" | "controls";
type StatusFilter = "all" | "checked" | "pending";
type SortMode = "newest" | "oldest" | "name" | "status";

const EMPTY_STATS: Stats = {
  total: 0,
  totalPlayers: 0,
  checkedIn: 0,
  pending: 0,
  bgmiCount: 0,
  bgmiCheckedIn: 0,
  freefireCount: 0,
  freefireCheckedIn: 0,
};

function downloadCsvFile(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

export function AdminDashboard() {
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [records, setRecords] = useState<RegistrationRecord[]>([]);
  const [storageBackend, setStorageBackend] = useState<"supabase" | "local-ephemeral" | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>("all");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  const [selectedRecord, setSelectedRecord] = useState<RegistrationRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resendInfo, setResendInfo] = useState<EmailSendResult | null>(null);

  // Quick scanner / manual ticket lookup
  const [scanInput, setScanInput] = useState("");

  const fetchList = async (activePin: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tickets", {
        headers: { "x-admin-pin": activePin },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Access denied.");
        setAuthenticated(false);
        return;
      }
      setStats(data.stats);
      setRecords(data.registrations);
      setStorageBackend(
        data.storageBackend === "supabase" ? "supabase" : "local-ephemeral"
      );
      setAuthenticated(true);

      // Keep modal record synced after updates
      setSelectedRecord((prev) =>
        prev
          ? (data.registrations as RegistrationRecord[]).find(
              (r) => r.ticketId === prev.ticketId
            ) ?? null
          : null
      );
    } catch {
      setError("Network error while loading registrations.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetchList(pin);
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setPin("");
    setRecords([]);
    setSelectedRecord(null);
    setNotice("");
    setError("");
  };

  const toggleCheckIn = async (record: RegistrationRecord, nextCheckedIn: boolean) => {
    setBusyId(record.ticketId);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          ticketId: record.ticketId,
          code: record.verifyCode,
          checkedIn: nextCheckedIn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not update check-in status.");
        return;
      }
      setNotice(
        `${record.ticketId} marked as ${nextCheckedIn ? "CHECKED IN" : "PENDING"}.`
      );
      await fetchList(pin);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (record: RegistrationRecord) => {
    const label =
      record.entryType === "squad"
        ? `${record.squadName} (${record.ticketId})`
        : `${record.fullName} (${record.ticketId})`;
    if (!window.confirm(`Permanently delete registration for ${label}?`)) return;

    setBusyId(record.ticketId);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(record.ticketId)}`, {
        method: "DELETE",
        headers: { "x-admin-pin": pin },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not delete registration.");
        return;
      }
      setSelectedRecord(null);
      setNotice(`Deleted registration ${record.ticketId}.`);
      await fetchList(pin);
    } finally {
      setBusyId(null);
    }
  };

  const handleResendEmail = async (record: RegistrationRecord) => {
    setBusyId(record.ticketId);
    setError("");
    setNotice("");
    setResendInfo(null);
    try {
      const res = await fetch(
        `/api/tickets/${encodeURIComponent(record.ticketId)}/resend`,
        {
          method: "POST",
          headers: { "x-admin-pin": pin },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not resend email.");
        return;
      }
      setResendInfo(data.emailStatus as EmailSendResult);
      setNotice(
        data.ok
          ? `Confirmation email re-sent to ${record.email}.`
          : `Resend failed: ${data.emailStatus?.error || "Unknown error"}`
      );
      await fetchList(pin);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const raw = scanInput.trim();
    if (!raw) return;

    // Supports pasting either Ticket ID ("SEN27-FF-XXXXXX") OR full scanned verify URL
    let extractedId = raw;
    const match = raw.match(/SEN27-(?:BG|FF)-[A-Z0-9]+/i);
    if (match) extractedId = match[0];

    const found = records.find(
      (r) => r.ticketId.toUpperCase() === extractedId.toUpperCase()
    );
    if (!found) {
      setError(`No registration found matching "${extractedId}".`);
      return;
    }
    setResendInfo(null);
    setSelectedRecord(found);
    setScanInput("");
  };

  // CSV Exports
  const exportAllCsv = () => {
    const header = [
      "Ticket ID",
      "Verify Code",
      "Game",
      "Entry Type",
      "Squad Name",
      "Squad Tag",
      "Name / Captain",
      "College ID",
      "Phone",
      "Email",
      "IGN / Roster Summary",
      "Checked In",
      "Checked In At (IST)",
      "Registered At (IST)",
    ];
    const lines = [header.map(csvCell).join(",")];
    records.forEach((r) => {
      const roster =
        r.entryType === "squad" || r.players?.length
          ? [
              ...(r.players || []).map(
                (p, i) => `P${i + 1}: ${p.fullName} | ${p.ign} (${p.uid})`
              ),
            ]
              .filter(Boolean)
              .join(" ; ")
          : `${r.ign || ""} (${r.uid || ""})`;
      lines.push(
        [
          r.ticketId,
          r.verifyCode,
          r.game.toUpperCase(),
          r.entryType,
          r.squadName || "",
          r.squadTag || "",
          r.fullName,
          r.collegeId,
          r.phone,
          r.email,
          roster,
          r.checkedIn ? "YES" : "NO",
          r.checkedInAt ? formatIstTimestamp(r.checkedInAt) : "",
          formatIstTimestamp(r.createdAt),
        ]
          .map(csvCell)
          .join(",")
      );
    });
    downloadCsvFile("sen-battle-arena-2027-all-registrations.csv", lines.join("\n"));
  };

  const exportBgmiCsv = () => {
    const bgmi = records.filter((r) => r.game === "bgmi");
    const header = [
      "Ticket ID",
      "Full Name",
      "College ID",
      "Phone",
      "Email",
      "BGMI IGN",
      "BGMI UID",
      "Checked In",
    ];
    const lines = [header.map(csvCell).join(",")];
    bgmi.forEach((r) => {
      lines.push(
        [
          r.ticketId,
          r.fullName,
          r.collegeId,
          r.phone,
          r.email,
          r.ign || "",
          r.uid || "",
          r.checkedIn ? "YES" : "NO",
        ]
          .map(csvCell)
          .join(",")
      );
    });
    downloadCsvFile("sen-battle-arena-2027-bgmi.csv", lines.join("\n"));
  };

  const exportFreeFireCsv = () => {
    const ff = records.filter((r) => r.game === "freefire");
    const header = [
      "Ticket ID",
      "Squad Name",
      "Tag",
      "Role",
      "Player Name",
      "Free Fire IGN",
      "Free Fire UID",
      "Captain Phone",
      "Captain College ID",
      "Checked In",
    ];
    const lines = [header.map(csvCell).join(",")];
    ff.forEach((r) => {
      (r.players || []).forEach((p, idx) => {
        lines.push(
          [
            r.ticketId,
            r.squadName || "",
            r.squadTag || "",
            idx === 0 ? "Captain / IGL" : `Player ${idx + 1}`,
            p.fullName,
            p.ign,
            p.uid,
            r.phone,
            r.collegeId,
            r.checkedIn ? "YES" : "NO",
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });
    downloadCsvFile("sen-battle-arena-2027-freefire-squads.csv", lines.join("\n"));
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = records.filter((r) => {
      if (activeTab === "bgmi" && r.game !== "bgmi") return false;
      if (activeTab === "freefire" && r.game !== "freefire") return false;
      if (statusFilter === "checked" && !r.checkedIn) return false;
      if (statusFilter === "pending" && r.checkedIn) return false;
      if (!q) return true;
      const inRoster = (r.players || []).some(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.ign.toLowerCase().includes(q) ||
          p.uid.toLowerCase().includes(q)
      );
      return (
        r.ticketId.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.collegeId.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.squadName || "").toLowerCase().includes(q) ||
        (r.squadTag || "").toLowerCase().includes(q) ||
        (r.ign || "").toLowerCase().includes(q) ||
        (r.uid || "").toLowerCase().includes(q) ||
        inRoster
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortMode === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortMode === "name") {
        const na = a.squadName || a.fullName;
        const nb = b.squadName || b.fullName;
        return na.localeCompare(nb);
      }
      if (sortMode === "status") {
        return Number(b.checkedIn) - Number(a.checkedIn);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return sorted;
  }, [records, activeTab, statusFilter, query, sortMode]);

  const checkInPct =
    stats.total > 0 ? Math.round((stats.checkedIn / stats.total) * 100) : 0;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  return (
    <main className="min-h-screen bg-carbon-950 text-ink-primary px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-7xl">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 mb-8">
          <Link href="/" className="hover:opacity-90 transition-opacity">
            <SenLogo />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-900 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary hover:border-arena-orange hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Event Site
            </Link>
            {authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-900 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock
              </button>
            )}
          </div>
        </header>

        {!authenticated ? (
          <div className="mx-auto max-w-md border border-white/15 bg-carbon-900 p-8 cut-tr mt-10">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange mb-2">
              <Lock className="h-4 w-4" />
              Protected Organiser Portal
            </div>
            <h1 className="font-display text-4xl font-bold uppercase text-ink-primary">
              All Registrations Console
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Unlock to inspect every BGMI player, Free Fire 4-player squad roster, email dispatch status, CSV exports, and campus gate check-ins.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-secondary mb-1.5"
                >
                  Organiser PIN
                </label>
                <input
                  id="admin-pin-input"
                  type="password"
                  required
                  autoFocus
                  placeholder="Enter organiser PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full border border-white/15 bg-carbon-950 px-4 py-3 font-mono text-sm text-ink-primary focus:border-arena-orange focus:outline-none"
                />
              </div>

              {error && (
                <div className="border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-arena-orange px-5 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn cursor-pointer"
              >
                {loading ? "Verifying PIN..." : "Open Registrations Dashboard"}
              </button>

              <p className="text-[11px] font-mono text-ink-muted">
                Tip: set <code>ADMIN_PIN</code> in <code>.env.local</code> before deploying publicly.
              </p>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Title & Global Actions */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-arena-orange">
                  <ShieldCheck className="h-4 w-4" />
                  SEN BATTLE ARENA 2027 · Organiser Portal
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-ink-primary mt-1">
                  All Registrations &amp; Check-In
                </h1>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fetchList(pin)}
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-900 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] hover:border-arena-orange cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={exportBgmiCsv}
                  disabled={stats.bgmiCount === 0}
                  className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-900 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary hover:text-ink-primary hover:border-arena-orange disabled:opacity-40 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-arena-orange" />
                  BGMI CSV
                </button>
                <button
                  type="button"
                  onClick={exportFreeFireCsv}
                  disabled={stats.freefireCount === 0}
                  className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-900 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary hover:text-ink-primary hover:border-[#E03124] disabled:opacity-40 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#FF6B5B]" />
                  FF Squads CSV
                </button>
                <button
                  type="button"
                  onClick={exportAllCsv}
                  disabled={records.length === 0}
                  className="inline-flex items-center gap-1.5 bg-arena-orange px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-40 cut-btn-sm cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export All CSV
                </button>
              </div>
            </div>

            {/* Storage Connection Status Banner */}
            {storageBackend === "local-ephemeral" && (
              <div className="border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 space-y-1">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">
                  Warning: Temporary Server Storage Active (Supabase Not Connected)
                </div>
                <p>
                  Registrations, check-ins, matches, and announcements are currently saving to temporary container files (<code>data/*.json</code>) and will be wiped on every deploy/restart. Add <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> in your hosting environment variables (Wasmer) to persist data permanently in Supabase.
                </p>
              </div>
            )}
            {storageBackend === "supabase" && (
              <div className="inline-flex items-center gap-2 border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                Database: Supabase Connected (Persistent)
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="border border-white/12 bg-carbon-900 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                  Total Tickets
                </div>
                <div className="mt-1.5 font-display text-4xl font-bold tabular text-ink-primary">
                  {stats.total}
                </div>
              </div>
              <div className="border border-white/12 bg-carbon-900 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                  Total Players
                </div>
                <div className="mt-1.5 font-display text-4xl font-bold tabular text-ink-primary">
                  {stats.totalPlayers}
                </div>
              </div>
              <div className="border border-white/12 bg-carbon-900 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                  BGMI Entries
                </div>
                <div className="mt-1.5 font-display text-4xl font-bold tabular text-arena-orange">
                  {stats.bgmiCount}
                </div>
                <div className="font-mono text-[10px] text-ink-muted">
                  {stats.bgmiCheckedIn} checked in
                </div>
              </div>
              <div className="border border-white/12 bg-carbon-900 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                  FF Squads
                </div>
                <div className="mt-1.5 font-display text-4xl font-bold tabular text-[#FF6B5B]">
                  {stats.freefireCount}
                </div>
                <div className="font-mono text-[10px] text-ink-muted">
                  {stats.freefireCheckedIn} checked in
                </div>
              </div>
              <div className="col-span-2 lg:col-span-1 border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-emerald-300">
                  <span>Gate Check-In</span>
                  <span className="tabular">{checkInPct}%</span>
                </div>
                <div className="mt-1.5 font-display text-4xl font-bold tabular text-emerald-400">
                  {stats.checkedIn}
                  <span className="text-xl text-ink-muted font-medium">
                    /{stats.total}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full bg-carbon-950 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-transform duration-500 origin-left"
                    style={{ transform: `scaleX(${checkInPct / 100})` }}
                  />
                </div>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="flex items-center justify-between border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError("")}
                  aria-label="Dismiss error"
                  className="cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {notice && (
              <div className="flex items-center justify-between border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={() => setNotice("")}
                  aria-label="Dismiss notice"
                  className="cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Main View Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 border border-white/12 bg-carbon-900">
              {[
                { id: "all" as const, label: `All (${stats.total})`, icon: Users },
                { id: "bgmi" as const, label: `BGMI (${stats.bgmiCount})`, icon: Crosshair },
                {
                  id: "freefire" as const,
                  label: `Free Fire (${stats.freefireCount})`,
                  icon: Flame,
                },
                { id: "scanner" as const, label: "QR Scanner", icon: QrCode },
                { id: "leaderboard" as const, label: "Points", icon: Trophy },
                { id: "studio" as const, label: "Certs & Studio", icon: Award },
                { id: "controls" as const, label: "Rooms & Notice", icon: Sliders },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center justify-center gap-2 py-3.5 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                      active
                        ? "border-arena-orange bg-carbon-950 text-ink-primary"
                        : "border-transparent text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-arena-orange" : ""}`}
                      strokeWidth={1.75}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "leaderboard" ? (
              <AdminTournamentControls
                mode="leaderboard"
                pin={pin}
                onNotice={setNotice}
                onError={setError}
              />
            ) : activeTab === "studio" ? (
              <GraphicsStudio
                embedded
                pin={pin}
                onNotice={setNotice}
                onError={setError}
              />
            ) : activeTab === "controls" ? (
              <AdminTournamentControls
                mode="controls"
                pin={pin}
                onNotice={setNotice}
                onError={setError}
              />
            ) : activeTab === "scanner" ? (
              <div className="border border-white/12 bg-carbon-900 p-6 sm:p-8 cut-tr space-y-6 max-w-3xl">
                <div>
                  <h2 className="font-display text-3xl font-bold uppercase text-ink-primary">
                    Camera QR Scanner &amp; Quick Check-In
                  </h2>
                  <p className="mt-1.5 text-sm text-ink-secondary">
                    Scan any student&apos;s QR entry pass directly with your phone/laptop camera, or paste the scanned URL / Ticket ID below.
                  </p>
                </div>

                <QrScanner
                  onScan={async (decoded) => {
                    setError("");
                    setNotice("");
                    const match = decoded.match(/SEN27-(?:BG|FF)-[A-Z0-9]+/i);
                    const id = (match ? match[0] : decoded.trim()).toUpperCase();
                    const found = records.find(
                      (r) => r.ticketId.toUpperCase() === id
                    );
                    if (found) {
                      setResendInfo(null);
                      setSelectedRecord(found);
                      setNotice(`Scanned ticket ${found.ticketId}!`);
                      return;
                    }
                    // Fall back to live server lookup in case student registered after /admin opened
                    try {
                      const res = await fetch(
                        `/api/ticket/${encodeURIComponent(id)}`,
                        { cache: "no-store" }
                      );
                      if (res.ok) {
                        await fetchList(pin);
                        const freshRes = await fetch("/api/tickets", {
                          headers: { "x-admin-pin": pin },
                          cache: "no-store",
                        });
                        if (freshRes.ok) {
                          const freshData = await freshRes.json();
                          const liveFound = (freshData.registrations as RegistrationRecord[]).find(
                            (r) => r.ticketId.toUpperCase() === id
                          );
                          if (liveFound) {
                            setResendInfo(null);
                            setSelectedRecord(liveFound);
                            setNotice(`Scanned ticket ${liveFound.ticketId}!`);
                            return;
                          }
                        }
                      }
                    } catch {
                      // ignore and fall through to not-found message
                    }
                    setError(`Scanned "${id}" — not found in registrations.`);
                  }}
                />

                <form
                  onSubmit={handleQuickLookup}
                  className="pt-5 border-t border-white/10 flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="text"
                    placeholder="Or paste QR URL / enter SEN27-BG-XXXXXX..."
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    className="flex-1 border border-white/15 bg-carbon-950 px-4 py-3 font-mono text-sm text-ink-primary focus:border-arena-orange focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="bg-arena-orange px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
                  >
                    Find Ticket
                  </button>
                </form>
              </div>
            ) : (
              <>
                {/* Search & Filters */}
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
                    <input
                      type="text"
                      placeholder="Search Ticket ID, Name, Squad, Player IGN/UID, College ID, Phone, or Email..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="w-full border border-white/15 bg-carbon-900 pl-10 pr-4 py-2.5 text-sm text-ink-primary focus:border-arena-orange focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <select
                      aria-label="Filter by check-in status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                      className="border border-white/15 bg-carbon-900 px-3 py-2.5 font-mono text-xs uppercase text-ink-primary focus:border-arena-orange focus:outline-none"
                    >
                      <option value="all">All Status</option>
                      <option value="checked">Checked In</option>
                      <option value="pending">Pending</option>
                    </select>

                    <select
                      aria-label="Sort registrations"
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      className="border border-white/15 bg-carbon-900 px-3 py-2.5 font-mono text-xs uppercase text-ink-primary focus:border-arena-orange focus:outline-none"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="name">Name A–Z</option>
                      <option value="status">Checked In First</option>
                    </select>
                  </div>
                </div>

                {/* Registrations Table / Free Fire Squad Cards */}
                {activeTab === "freefire" ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filtered.length === 0 ? (
                      <div className="lg:col-span-2 border border-white/12 bg-carbon-900 p-12 text-center text-sm text-ink-muted">
                        No Free Fire squad registrations found.
                      </div>
                    ) : (
                      filtered.map((r) => (
                        <article
                          key={r.ticketId}
                          className="border border-white/12 border-l-4 border-l-[#E03124] bg-carbon-900 p-5 flex flex-col justify-between gap-4 cut-tr"
                        >
                          <div>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="font-mono text-[10.5px] text-ink-muted tabular">
                                  {r.ticketId}
                                  {r.collegeId ? ` · Capt ID: ${r.collegeId}` : ""}
                                </div>
                                <h3 className="font-display text-3xl font-bold uppercase text-ink-primary mt-0.5">
                                  {r.squadName}
                                  {r.squadTag && (
                                    <span className="ml-2 text-xl text-[#FF6B5B]">
                                      [{r.squadTag}]
                                    </span>
                                  )}
                                </h3>
                                <div className="text-xs text-ink-secondary mt-0.5">
                                  Captain: {r.fullName} · {r.phone}
                                  {r.email ? ` · ${r.email}` : ""}
                                </div>
                              </div>

                              <span
                                className={`px-2 py-0.5 font-mono text-[10px] font-semibold uppercase border ${
                                  r.checkedIn
                                    ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                                    : "border-white/15 bg-white/[0.04] text-ink-muted"
                                }`}
                              >
                                {r.checkedIn ? "Checked In" : "Pending"}
                              </span>
                            </div>

                            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(r.players || []).map((p, idx) => (
                                <div
                                  key={p.uid}
                                  className="border border-white/[0.08] bg-carbon-950 px-3 py-2 text-xs flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <span className="font-mono text-ink-muted mr-1">
                                      0{idx + 1}.
                                    </span>
                                    <span className="font-medium text-ink-primary">
                                      {p.ign}
                                    </span>
                                    <div className="text-[11px] text-ink-secondary truncate pl-5">
                                      {p.fullName}
                                    </div>
                                  </div>
                                  <span className="font-mono text-[10.5px] text-ink-muted tabular shrink-0">
                                    {p.uid}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                            <button
                              type="button"
                              onClick={() => {
                                setResendInfo(null);
                                setSelectedRecord(r);
                              }}
                              className="font-mono text-[11px] uppercase tracking-[0.1em] text-arena-orange hover:underline cursor-pointer"
                            >
                              Full Details &amp; QR →
                            </button>

                            <div className="flex items-center gap-2">
                              {r.checkedIn ? (
                                <button
                                  type="button"
                                  disabled={busyId === r.ticketId}
                                  onClick={() => toggleCheckIn(r, false)}
                                  className="inline-flex items-center gap-1 border border-white/15 px-3 py-1.5 font-mono text-[10.5px] uppercase text-ink-secondary hover:text-ink-primary cursor-pointer"
                                >
                                  <Undo2 className="h-3 w-3" />
                                  Undo
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyId === r.ticketId}
                                  onClick={() => toggleCheckIn(r, true)}
                                  className="inline-flex items-center gap-1 bg-emerald-500 px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase text-carbon-950 hover:bg-emerald-400 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Check In
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="border border-white/12 bg-carbon-900 overflow-x-auto">
                    <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/12 bg-carbon-950 font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                          <th className="py-3.5 px-4">Ticket ID</th>
                          <th className="py-3.5 px-4">Game</th>
                          <th className="py-3.5 px-4">Player / Squad</th>
                          <th className="py-3.5 px-4">Contact</th>
                          <th className="py-3.5 px-4">College ID</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filtered.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-16 text-center text-sm text-ink-muted"
                            >
                              No matching registrations yet. New submissions appear here instantly.
                            </td>
                          </tr>
                        ) : (
                          filtered.map((r) => (
                            <tr
                              key={r.ticketId}
                              onClick={() => {
                                setResendInfo(null);
                                setSelectedRecord(r);
                              }}
                              className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-4 font-mono text-xs text-ink-primary tabular">
                                {r.ticketId}
                                <div className="text-[10px] text-ink-muted">
                                  {formatIstTimestamp(r.createdAt).replace(/ IST$/, "")}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-carbon-950 ${
                                    r.game === "freefire"
                                      ? "bg-[#E03124]"
                                      : "bg-arena-orange"
                                  }`}
                                >
                                  {r.game === "freefire" ? "Free Fire" : "BGMI"}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-ink-primary">
                                  {r.entryType === "squad" || r.players?.length
                                    ? `${r.squadName}${r.squadTag ? ` [${r.squadTag}]` : ""}`
                                    : r.fullName}
                                </div>
                                <div className="text-xs text-ink-muted">
                                  {r.entryType === "squad" || r.players?.length
                                    ? `Capt: ${r.fullName} · ${r.players?.length || 4} players`
                                    : `IGN: ${r.ign} · UID: ${r.uid}`}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-ink-secondary font-mono">
                                <div>{r.phone}</div>
                                {r.email && (
                                  <div className="text-ink-muted truncate max-w-[180px]">
                                    {r.email}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-xs text-ink-secondary">
                                {r.collegeId || <span className="text-ink-muted">—</span>}
                              </td>
                              <td className="py-3.5 px-4">
                                {r.checkedIn ? (
                                  <span className="inline-flex flex-col">
                                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase text-emerald-400">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Checked In
                                    </span>
                                    {r.checkedInAt && (
                                      <span className="font-mono text-[9.5px] text-ink-muted">
                                        {formatIstTimestamp(r.checkedInAt)}
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="font-mono text-[10.5px] uppercase text-ink-muted">
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td
                                className="py-3.5 px-4 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-2">
                                  {r.checkedIn ? (
                                    <button
                                      type="button"
                                      disabled={busyId === r.ticketId}
                                      onClick={() => toggleCheckIn(r, false)}
                                      className="inline-flex items-center gap-1 border border-white/15 px-2.5 py-1.5 font-mono text-[10px] uppercase text-ink-secondary hover:text-ink-primary cursor-pointer"
                                    >
                                      <Undo2 className="h-3 w-3" />
                                      Undo
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busyId === r.ticketId}
                                      onClick={() => toggleCheckIn(r, true)}
                                      className="inline-flex items-center gap-1 bg-emerald-500 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase text-carbon-950 hover:bg-emerald-400 cursor-pointer"
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      Check In
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyId === r.ticketId}
                                    onClick={() => handleDelete(r)}
                                    aria-label={`Delete ${r.ticketId}`}
                                    className="inline-flex items-center justify-center border border-white/12 p-1.5 text-ink-muted hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Registration Detail Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedRecord(null)}
        >
          <div
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-white/15 bg-carbon-900 p-6 sm:p-7 cut-tr"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedRecord(null)}
              aria-label="Close registration details"
              className="absolute top-4 right-4 border border-white/15 bg-carbon-950 p-2 text-ink-secondary hover:text-ink-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-10">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
                {selectedRecord.game === "freefire"
                  ? "Free Fire Squad Registration"
                  : "BGMI Squad Registration"}
              </div>
              <h2 className="font-display text-4xl font-bold uppercase text-ink-primary mt-0.5">
                {selectedRecord.entryType === "squad" || selectedRecord.players?.length
                  ? `${selectedRecord.squadName}${selectedRecord.squadTag ? ` [${selectedRecord.squadTag}]` : ""}`
                  : selectedRecord.fullName}
              </h2>
              <div className="font-mono text-xs text-ink-muted mt-1">
                {selectedRecord.ticketId} · SIG: {selectedRecord.verifyCode}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
              <div className="sm:col-span-2 space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="border border-white/10 bg-carbon-950 p-3">
                    <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                      {selectedRecord.entryType === "squad" || selectedRecord.players?.length ? "Captain / IGL" : "Player Name"}
                    </div>
                    <div className="text-ink-primary font-medium mt-0.5">
                      {selectedRecord.fullName}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-carbon-950 p-3">
                    <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                      {selectedRecord.collegeId ? "College ID" : "Captain Contact"}
                    </div>
                    <div className="font-mono text-ink-primary mt-0.5">
                      {selectedRecord.collegeId || selectedRecord.phone}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${selectedRecord.phone}`}
                    className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-950 px-3 py-2 font-mono text-xs text-ink-primary hover:border-arena-orange"
                  >
                    <Phone className="h-3.5 w-3.5 text-arena-orange" />
                    {selectedRecord.phone}
                  </a>
                  <a
                    href={`https://wa.me/91${selectedRecord.phone.replace(/\D/g, "").slice(-10)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 font-mono text-xs text-emerald-300 hover:bg-emerald-500/20"
                  >
                    WhatsApp
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {selectedRecord.email && (
                    <a
                      href={`mailto:${selectedRecord.email}`}
                      className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-950 px-3 py-2 font-mono text-xs text-ink-secondary hover:text-ink-primary"
                    >
                      <Mail className="h-3.5 w-3.5 text-arena-orange" />
                      {selectedRecord.email}
                    </a>
                  )}
                </div>

                {selectedRecord.entryType !== "squad" && !selectedRecord.players?.length ? (
                  <div className="border border-white/10 bg-carbon-950 p-3.5 flex items-center justify-between text-xs font-mono">
                    <span>
                      IGN: <strong className="text-ink-primary">{selectedRecord.ign}</strong>
                    </span>
                    <span>
                      UID: <strong className="text-arena-orange">{selectedRecord.uid}</strong>
                    </span>
                  </div>
                ) : (
                  <div className="border border-white/10 bg-carbon-950 p-3.5 space-y-2 text-xs">
                    <div className="font-mono text-[10px] uppercase text-ink-muted">
                      Active Squad Roster
                    </div>
                    {(selectedRecord.players || []).map((p, idx) => (
                      <div
                        key={p.uid}
                        className="flex items-center justify-between border-b border-white/[0.06] last:border-b-0 pb-1.5 last:pb-0"
                      >
                        <span>
                          <span className="font-mono text-ink-muted mr-1.5">
                            0{idx + 1}.
                          </span>
                          <strong className="text-ink-primary">{p.ign}</strong>{" "}
                          <span className="text-ink-secondary">({p.fullName})</span>
                        </span>
                        <span className="font-mono text-ink-muted tabular">{p.uid}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-[11px] font-mono text-ink-muted">
                  Registered: {formatIstTimestamp(selectedRecord.createdAt)}
                  {selectedRecord.checkedInAt && (
                    <>
                      <br />
                      Checked In: {formatIstTimestamp(selectedRecord.checkedInAt)}
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center gap-2 border border-white/10 bg-carbon-950 p-4">
                <div className="bg-white p-2.5">
                  <QRCodeSVG
                    value={buildVerifyUrl(
                      origin,
                      selectedRecord.ticketId,
                      selectedRecord.verifyCode
                    )}
                    size={132}
                    level="M"
                  />
                </div>
                <a
                  href={buildVerifyUrl(
                    origin,
                    selectedRecord.ticketId,
                    selectedRecord.verifyCode
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10px] uppercase text-arena-orange hover:underline inline-flex items-center gap-1"
                >
                  Verify URL
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {(() => {
              const activeEmail = resendInfo ?? (selectedRecord.emailLog
                ? {
                    sent: selectedRecord.emailLog.sent,
                    mode: selectedRecord.emailLog.mode,
                    to: selectedRecord.email,
                    from: selectedRecord.emailLog.from,
                    previewUrl: selectedRecord.emailLog.previewUrl,
                    error: selectedRecord.emailLog.error,
                  }
                : null);
              if (!activeEmail) return null;
              if (activeEmail.sent) {
                return (
                  <div className="mt-4 border border-arena-orange/35 bg-arena-orange/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-ink-primary">
                      {activeEmail.mode === "temp-ethereal"
                        ? `Temp mail ticket sent (preview for ${activeEmail.to}).`
                        : `Ticket email with QR code sent to ${activeEmail.to}.`}
                    </span>
                    {activeEmail.mode === "temp-ethereal" && activeEmail.previewUrl && (
                      <a
                        href={activeEmail.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-[11px] uppercase text-arena-orange hover:underline inline-flex items-center gap-1"
                      >
                        Open Email Preview
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                );
              }
              return (
                <div className="mt-4 border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  Email dispatch failed{activeEmail.error ? `: ${activeEmail.error}` : "."}
                </div>
              );
            })()}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-4">
              <div className="flex flex-wrap gap-2">
                {selectedRecord.checkedIn ? (
                  <button
                    type="button"
                    disabled={busyId === selectedRecord.ticketId}
                    onClick={() => toggleCheckIn(selectedRecord, false)}
                    className="inline-flex items-center gap-1.5 border border-white/20 px-4 py-2 font-mono text-[11px] uppercase hover:border-arena-orange cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo Check-In
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === selectedRecord.ticketId}
                    onClick={() => toggleCheckIn(selectedRecord, true)}
                    className="inline-flex items-center gap-1.5 bg-emerald-500 px-4 py-2 font-mono text-[11px] font-semibold uppercase text-carbon-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Checked In
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyId === selectedRecord.ticketId}
                  onClick={() => handleResendEmail(selectedRecord)}
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950 px-4 py-2 font-mono text-[11px] uppercase hover:border-arena-orange cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5 text-arena-orange" />
                  Resend Ticket Email
                </button>
              </div>

              <button
                type="button"
                disabled={busyId === selectedRecord.ticketId}
                onClick={() => handleDelete(selectedRecord)}
                className="inline-flex items-center gap-1.5 border border-rose-500/35 px-3.5 py-2 font-mono text-[11px] uppercase text-rose-300 hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
