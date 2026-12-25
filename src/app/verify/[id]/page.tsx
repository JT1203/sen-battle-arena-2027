"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Lock,
} from "lucide-react";
import { type PublicTicketView } from "@/lib/tickets";
import { formatIstTimestamp } from "@/lib/time";
import { SenLogo } from "@/components/SenLogo";

interface VerifyResponse {
  valid: boolean;
  signatureVerified?: boolean;
  signatureMismatch?: boolean;
  ticket?: PublicTicketView;
  error?: string;
}

function VerifyTicketContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const ticketId = params?.id ? decodeURIComponent(params.id) : "";
  const code = searchParams.get("code") ?? "";

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponse | null>(null);

  const [pin, setPin] = useState("");
  const [showPinBox, setShowPinBox] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [roomInfo, setRoomInfo] = useState<{
    matchLabel: string;
    map: string;
    roomId: string;
    password: string;
    note: string;
    published: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadRoom = async (t: PublicTicketView) => {
      if (!t.checkedIn) return;
      try {
        const res = await fetch(
          `/api/tournament-state?ticketId=${encodeURIComponent(t.ticketId)}&code=${encodeURIComponent(t.verifyCode)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = await res.json();
        const r = json?.state?.rooms?.[t.game];
        if (active && r?.published && r?.roomId) {
          setRoomInfo(r);
        }
      } catch {
        // silent
      }
    };

    const load = async () => {
      try {
        const res = await fetch(
          `/api/ticket/${encodeURIComponent(ticketId)}${code ? `?code=${encodeURIComponent(code)}` : ""}`
        );
        const data = (await res.json()) as VerifyResponse;
        if (active) {
          setResult(data);
          if (data.ticket && data.signatureVerified) {
            void loadRoom(data.ticket);
          }
        }
      } catch {
        if (active)
          setResult({
            valid: false,
            error: "Unable to contact ticket verification server.",
          });
      } finally {
        if (active) setLoading(false);
      }
    };
    if (ticketId) load();
    return () => {
      active = false;
    };
  }, [ticketId, code]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionMsg("");
    setCheckingIn(true);

    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId,
          code,
          pin,
          checkedIn: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data?.error || "Check-in failed.");
        return;
      }
      setResult((prev) =>
        prev
          ? { ...prev, ticket: data.ticket as PublicTicketView }
          : prev
      );
      setActionMsg("Student successfully checked in at campus gate.");
      setShowPinBox(false);
      // Fetch published room credentials now that player is checked in
      try {
        const t = data.ticket as PublicTicketView;
        const rRes = await fetch(
          `/api/tournament-state?ticketId=${encodeURIComponent(t.ticketId)}&code=${encodeURIComponent(t.verifyCode)}`,
          { cache: "no-store" }
        );
        if (rRes.ok) {
          const rJson = await rRes.json();
          const room = rJson?.state?.rooms?.[t.game];
          if (room?.published && room?.roomId) {
            setRoomInfo(room);
          }
        }
      } catch {
        // silent
      }
    } catch {
      setActionError("Network error while recording check-in.");
    } finally {
      setCheckingIn(false);
    }
  };

  const ticket = result?.ticket;
  const isForged = Boolean(result?.signatureMismatch);

  return (
    <main className="min-h-screen bg-carbon-950 text-ink-primary px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between gap-4 mb-8">
          <Link href="/" className="hover:opacity-90 transition-opacity">
            <SenLogo />
          </Link>
          <Link
            href="/admin/checkin"
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary hover:text-arena-orange"
          >
            Gate Console
          </Link>
        </div>

        <div className="border border-white/15 bg-carbon-900 overflow-hidden cut-tr">
          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-arena-orange mb-3" />
              <div className="font-mono text-xs uppercase tracking-[0.14em] text-ink-secondary">
                Verifying Entry Ticket...
              </div>
            </div>
          ) : !ticket || isForged ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center border border-rose-500/40 bg-rose-500/15 mb-4">
                <XCircle className="h-8 w-8 text-rose-400" strokeWidth={1.75} />
              </div>
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-rose-400">
                Entry Denied
              </div>
              <h1 className="mt-1 font-display text-4xl font-bold uppercase text-ink-primary">
                {isForged ? "Signature Mismatch" : "Invalid Ticket"}
              </h1>
              <p className="mt-3 text-sm text-ink-secondary">
                {isForged
                  ? "This QR code signature does not match the official registration record. Do not allow entry."
                  : result?.error || "No matching registration found."}
              </p>
              <Link
                href="/"
                className="mt-6 inline-flex items-center gap-2 border border-white/20 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-ink-primary hover:border-arena-orange"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Event Page
              </Link>
            </div>
          ) : (
            <div>
              {/* Verification Banner */}
              <div
                className={`p-6 border-b ${
                  ticket.checkedIn
                    ? "bg-amber-500/12 border-amber-400/35"
                    : "bg-emerald-500/12 border-emerald-500/35"
                }`}
              >
                <div className="flex items-center gap-3">
                  {ticket.checkedIn ? (
                    <AlertTriangle className="h-7 w-7 text-amber-300 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />
                  )}
                  <div>
                    <div
                      className={`font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] ${
                        ticket.checkedIn ? "text-amber-300" : "text-emerald-300"
                      }`}
                    >
                      {ticket.checkedIn
                        ? "Already Checked In"
                        : result.signatureVerified
                        ? "Authentic Signed Pass"
                        : "Valid Registration Record"}
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase leading-none text-ink-primary mt-0.5">
                      {ticket.checkedIn ? "Ticket Already Used" : "Valid For Entry"}
                    </h1>
                  </div>
                </div>
                {ticket.checkedInAt && (
                  <p className="mt-3 font-mono text-xs text-amber-200">
                    Scanned at: {formatIstTimestamp(ticket.checkedInAt)}
                  </p>
                )}
              </div>

              {/* Ticket Body */}
              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <span className="font-mono text-base font-bold text-ink-primary tabular">
                    {ticket.ticketId}
                  </span>
                  <span
                    className={`px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-carbon-950 ${
                      ticket.game === "freefire" ? "bg-[#E03124]" : "bg-arena-orange"
                    }`}
                  >
                    {ticket.game === "freefire" ? "Free Fire Squad" : "BGMI Individual"}
                  </span>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    {ticket.entryType === "squad" ? "Squad Name" : "Student Name"}
                  </div>
                  <div className="font-display text-4xl font-bold uppercase text-ink-primary">
                    {ticket.entryType === "squad"
                      ? `${ticket.squadName}${ticket.squadTag ? ` [${ticket.squadTag}]` : ""}`
                      : ticket.fullName}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="border border-white/10 bg-carbon-950 p-3">
                    <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                      {ticket.entryType === "squad" ? "Captain / IGL" : "College ID"}
                    </div>
                    <div className="font-medium text-ink-primary mt-0.5">
                      {ticket.entryType === "squad" ? ticket.fullName : ticket.collegeId}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-carbon-950 p-3">
                    <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                      {ticket.entryType === "squad" ? "Captain ID" : "Phone"}
                    </div>
                    <div className="font-mono text-ink-primary mt-0.5">
                      {ticket.entryType === "squad" ? ticket.collegeId : ticket.phoneMasked}
                    </div>
                  </div>
                </div>

                {ticket.entryType === "individual" && (
                  <div className="border border-white/10 bg-carbon-950 p-3.5 text-sm flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase text-ink-muted block">
                        BGMI IGN
                      </span>
                      <span className="font-medium text-ink-primary">{ticket.ign}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-[10px] uppercase text-ink-muted block">
                        UID
                      </span>
                      <span className="font-mono text-ink-primary tabular">{ticket.uid}</span>
                    </div>
                  </div>
                )}

                {ticket.entryType === "squad" && ticket.players && (
                  <div className="border border-white/10 bg-carbon-950 p-4 space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                      Verified Roster
                    </div>
                    {ticket.players.map((p, idx) => (
                      <div
                        key={p.uid}
                        className="flex items-center justify-between text-xs border-b border-white/[0.06] last:border-b-0 pb-2 last:pb-0"
                      >
                        <div>
                          <span className="font-mono text-ink-muted mr-1.5">
                            0{idx + 1}.
                          </span>
                          <span className="font-medium text-ink-primary">{p.ign}</span>
                          <span className="text-ink-secondary ml-1.5">({p.fullName})</span>
                        </div>
                        <span className="font-mono text-ink-muted tabular">{p.uid}</span>
                      </div>
                    ))}
                    {ticket.substitute && (
                      <div className="flex items-center justify-between text-xs pt-2 border-t border-dashed border-white/15">
                        <div>
                          <span className="font-mono text-arena-orange mr-1.5">SUB</span>
                          <span className="text-ink-primary">{ticket.substitute.ign}</span>
                          <span className="text-ink-secondary ml-1.5">
                            ({ticket.substitute.fullName})
                          </span>
                        </div>
                        <span className="font-mono text-ink-muted tabular">
                          {ticket.substitute.uid}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {actionMsg && (
                  <div className="border border-emerald-500/40 bg-emerald-500/12 p-3 text-xs text-emerald-200">
                    {actionMsg}
                  </div>
                )}

                {/* Live Room ID & Password (unlocked strictly after check-in) */}
                {roomInfo && (
                  <div className="border border-arena-orange/50 bg-arena-orange/10 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-arena-orange">
                        Live Match Room Credentials
                      </span>
                      <span className="font-mono text-[10px] uppercase text-ink-secondary">
                        Map: {roomInfo.map}
                      </span>
                    </div>
                    <div className="text-xs text-ink-secondary">{roomInfo.matchLabel}</div>
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="border border-white/15 bg-carbon-950 p-2.5">
                        <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                          Room ID
                        </div>
                        <div className="font-mono text-base font-bold text-ink-primary select-all">
                          {roomInfo.roomId}
                        </div>
                      </div>
                      <div className="border border-white/15 bg-carbon-950 p-2.5">
                        <div className="font-mono text-[9.5px] uppercase text-ink-muted">
                          Password
                        </div>
                        <div className="font-mono text-base font-bold text-arena-orange select-all">
                          {roomInfo.password || "None"}
                        </div>
                      </div>
                    </div>
                    {roomInfo.note && (
                      <p className="text-[11px] text-ink-secondary pt-1">{roomInfo.note}</p>
                    )}
                  </div>
                )}

                {actionError && (
                  <div className="border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-200">
                    {actionError}
                  </div>
                )}

                {/* Gate Volunteer Check-in Control */}
                {!ticket.checkedIn && (
                  <div className="pt-2 border-t border-white/10">
                    {!showPinBox ? (
                      <button
                        type="button"
                        onClick={() => setShowPinBox(true)}
                        className="w-full inline-flex items-center justify-center gap-2 bg-arena-orange px-5 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot cut-btn cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                        Volunteer: Mark Checked In at Gate
                      </button>
                    ) : (
                      <form onSubmit={handleCheckIn} className="space-y-3">
                        <label
                          htmlFor="gate-pin"
                          className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-secondary"
                        >
                          <Lock className="h-3.5 w-3.5 text-arena-orange" />
                          Enter Organiser Gate PIN
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="gate-pin"
                            type="password"
                            required
                            placeholder="Enter gate PIN"
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            className="flex-1 border border-white/20 bg-carbon-950 px-3.5 py-2.5 font-mono text-sm text-ink-primary focus:border-arena-orange focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={checkingIn}
                            className="bg-emerald-500 px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-carbon-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                          >
                            {checkingIn ? "..." : "Confirm"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between text-xs font-mono text-ink-muted">
                  <Link href="/" className="hover:text-ink-primary inline-flex items-center gap-1">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Event Home
                  </Link>
                  <span>SIG: {ticket.verifyCode}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function VerifyTicketPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-carbon-950 text-ink-primary flex items-center justify-center p-8">
          <div className="font-mono text-xs uppercase tracking-[0.16em] text-ink-secondary">
            Loading Ticket Verification...
          </div>
        </main>
      }
    >
      <VerifyTicketContent />
    </Suspense>
  );
}
