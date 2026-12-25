"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Crosshair,
  Flame,
  Lock,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Plus,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Users,
  ShieldCheck,
  Loader2,
  MailCheck,
  Search,
} from "lucide-react";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { type EmailSendResult, type PublicTicketView } from "@/lib/tickets";
import { SectionHeader } from "@/components/SectionHeader";
import { EntryTicket } from "@/components/EntryTicket";

const STORAGE_KEY = "sen_arena_2027_saved_tickets";

interface PlayerDraft {
  fullName: string;
  ign: string;
  uid: string;
}

const EMPTY_PLAYER = (): PlayerDraft => ({ fullName: "", ign: "", uid: "" });

export function Registration() {
  const { registration } = EVENT_CONFIG;
  const isOpen = registration.status === "open";

  const [mode, setMode] = useState<"form" | "ticket" | "lookup">("form");
  const [selectedGame, setSelectedGame] = useState<GameId>("bgmi");
  const [bgmiEntryMode, setBgmiEntryMode] = useState<"individual" | "squad">("individual");

  // Find My Ticket lookup state
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupCollegeId, setLookupCollegeId] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    fetch("/api/tournament-state", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.state?.bgmiEntryMode === "squad") setBgmiEntryMode("squad");
      })
      .catch(() => {});
  }, []);

  const isSquadForm =
    selectedGame === "freefire" ||
    (selectedGame === "bgmi" && bgmiEntryMode === "squad");

  // Shared fields (Student / Captain)
  const [fullName, setFullName] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  // BGMI fields
  const [bgmiIgn, setBgmiIgn] = useState("");
  const [bgmiUid, setBgmiUid] = useState("");

  // Free Fire Squad fields
  const [squadName, setSquadName] = useState("");
  const [squadTag, setSquadTag] = useState("");
  const [players, setPlayers] = useState<PlayerDraft[]>([
    EMPTY_PLAYER(),
    EMPTY_PLAYER(),
    EMPTY_PLAYER(),
    EMPTY_PLAYER(),
  ]);
  const [showSub, setShowSub] = useState(false);
  const [substitute, setSubstitute] = useState<PlayerDraft>(EMPTY_PLAYER());

  const [acceptedRules, setAcceptedRules] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Tickets saved on this device + currently viewed ticket
  const [savedTickets, setSavedTickets] = useState<PublicTicketView[]>([]);
  const [activeTicket, setActiveTicket] = useState<PublicTicketView | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailSendResult | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSavedTickets(parsed);
          setActiveTicket(parsed[0]);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistTicket = (ticket: PublicTicketView) => {
    setSavedTickets((prev) => {
      const next = [ticket, ...prev.filter((t) => t.ticketId !== ticket.ticketId)].slice(0, 10);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const updatePlayer = (index: number, field: keyof PlayerDraft, value: string) => {
    setPlayers((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const resetForm = () => {
    setFullName("");
    setCollegeId("");
    setPhone("");
    setEmail("");
    setBgmiIgn("");
    setBgmiUid("");
    setSquadName("");
    setSquadTag("");
    setPlayers([EMPTY_PLAYER(), EMPTY_PLAYER(), EMPTY_PLAYER(), EMPTY_PLAYER()]);
    setSubstitute(EMPTY_PLAYER());
    setShowSub(false);
    setAcceptedRules(false);
    setError("");
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLookupBusy(true);
    try {
      const res = await fetch("/api/ticket/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: lookupPhone,
          collegeId: lookupCollegeId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data?.error || "Ticket not found.");
        return;
      }
      const found = (data.tickets || []) as PublicTicketView[];
      if (found.length > 0) {
        found.forEach((t) => persistTicket(t));
        setActiveTicket(found[0]);
        setEmailStatus(null);
        setMode("ticket");
      }
    } catch {
      setLookupError("Network error while searching for your ticket.");
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = !isSquadForm
        ? {
            game: "bgmi",
            fullName,
            collegeId,
            phone,
            email,
            ign: bgmiIgn,
            uid: bgmiUid,
            acceptedRules,
          }
        : {
            game: selectedGame,
            fullName,
            collegeId,
            phone,
            email,
            squadName,
            squadTag,
            players: players.map((p, idx) =>
              idx === 0 && !p.fullName.trim() ? { ...p, fullName } : p
            ),
            substitute: showSub ? substitute : null,
            acceptedRules,
          };

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Registration failed. Please check your details.");
        return;
      }

      const created = data.ticket as PublicTicketView;
      persistTicket(created);
      setActiveTicket(created);
      setEmailStatus((data.emailStatus as EmailSendResult) ?? null);
      setMode("ticket");
      resetForm();

      // Scroll smoothly to ticket top
      const sectionEl = document.getElementById("registration");
      sectionEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setError("Network error while creating your ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full border border-white/15 bg-carbon-900 px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none transition-colors";
  const labelCls =
    "block font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-ink-secondary mb-1.5";

  return (
    <section
      id="registration"
      className="relative bg-carbon-900 py-20 lg:py-28 border-b border-white/10"
    >
      <div
        className="pointer-events-none absolute inset-0 arena-hatch-bg opacity-50"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="02"
          eyebrow="Direct Registration & Digital Pass"
          title="Register & Get Entry Ticket"
          description="Register directly on this portal and immediately receive a signed, scannable QR entry pass for campus gate check-in on 02 January 2027."
          rightSlot={
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 border px-3.5 py-2 font-mono text-xs font-medium tracking-[0.14em] uppercase ${
                  isOpen
                    ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                    : "border-white/20 bg-white/[0.06] text-ink-primary"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOpen ? "bg-emerald-400" : "bg-ink-muted"
                  }`}
                  aria-hidden="true"
                />
                {isOpen ? "Registration Open" : "Registration Closed"}
              </span>

              <button
                type="button"
                onClick={() => setMode(mode === "lookup" ? "form" : "lookup")}
                className="inline-flex items-center gap-2 border border-white/20 bg-carbon-950 px-3.5 py-2 font-mono text-xs font-medium tracking-[0.12em] uppercase text-ink-secondary transition-colors hover:border-arena-orange hover:text-ink-primary cursor-pointer"
              >
                <Search className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                {mode === "lookup" ? "Back to Form" : "Find My Ticket"}
              </button>

              {savedTickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMode(mode === "ticket" ? "form" : "ticket")}
                  className="inline-flex items-center gap-2 border border-white/20 bg-carbon-950 px-3.5 py-2 font-mono text-xs font-medium tracking-[0.12em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cursor-pointer"
                >
                  <Ticket className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                  {mode === "ticket"
                    ? "New Registration"
                    : `My Ticket${savedTickets.length > 1 ? `s (${savedTickets.length})` : ""}`}
                </button>
              )}
            </div>
          }
        />

        <AnimatePresence mode="wait">
          {mode === "lookup" ? (
            <motion.div
              key="lookup-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-xl border border-white/12 bg-carbon-950 p-6 sm:p-8 cut-tr"
            >
              <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-arena-orange mb-1">
                Recover Entry Pass
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-bold uppercase text-ink-primary">
                Find My Ticket
              </h3>
              <p className="mt-2 text-sm text-ink-secondary">
                Switched phones or cleared browser storage? Enter your registered mobile number and college ID to pull up your scannable QR ticket instantly.
              </p>

              <form onSubmit={handleLookup} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="lookup-phone" className={labelCls}>
                    Registered Mobile / WhatsApp Number *
                  </label>
                  <input
                    id="lookup-phone"
                    type="tel"
                    required
                    placeholder="10-digit number"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="lookup-collegeid" className={labelCls}>
                    Registered College Roll / Student ID *
                  </label>
                  <input
                    id="lookup-collegeid"
                    type="text"
                    required
                    placeholder="e.g. SVD2027-042"
                    value={lookupCollegeId}
                    onChange={(e) => setLookupCollegeId(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {lookupError && (
                  <div className="flex items-start gap-2 border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{lookupError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="w-full inline-flex items-center justify-center gap-2 bg-arena-orange px-5 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn cursor-pointer"
                >
                  {lookupBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Searching Records...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Retrieve My QR Ticket
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          ) : mode === "ticket" && activeTicket ? (
            <motion.div
              key="ticket-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border border-emerald-500/35 bg-emerald-500/10 px-5 py-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" strokeWidth={2} />
                  <div>
                    <div className="text-sm font-semibold text-emerald-200">
                      Registration Confirmed — Your Entry Ticket Is Ready
                    </div>
                    <div className="text-xs text-emerald-100/80">
                      Download the PNG or keep this page saved on your phone. Volunteers will scan the QR code at Sarvodaya College gate entry.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMode("form")}
                  className="inline-flex items-center gap-1.5 border border-emerald-400/40 bg-carbon-950/60 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-emerald-200 hover:bg-carbon-950 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  Register Another
                </button>
              </div>

              {/* Clean Student-Facing Ticket Confirmation Banner */}
              {emailStatus && (
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border px-5 py-4 ${
                    emailStatus.sent && emailStatus.mode === "smtp"
                      ? "border-arena-orange/35 bg-arena-orange/10"
                      : "border-white/15 bg-carbon-950"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MailCheck
                      className={`h-5 w-5 shrink-0 mt-0.5 ${
                        emailStatus.sent && emailStatus.mode === "smtp"
                          ? "text-arena-orange"
                          : "text-emerald-400"
                      }`}
                      strokeWidth={1.75}
                    />
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-ink-primary">
                        {emailStatus.sent && emailStatus.mode === "smtp"
                          ? `Ticket Sent to ${emailStatus.to}`
                          : "Entry Pass Ready — Save Your QR Ticket Below"}
                      </div>
                      <div className="text-xs text-ink-secondary">
                        {emailStatus.sent && emailStatus.mode === "smtp"
                          ? "Check your inbox (and spam folder) for your official entry pass and scannable QR code."
                          : "Your registration is confirmed and saved. Download the PNG pass below for campus gate scanning on 02 January 2027."}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Ticket Selector when student saved multiple entries */}
              {savedTickets.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {savedTickets.map((t) => {
                    const isCurrent = t.ticketId === activeTicket.ticketId;
                    return (
                      <button
                        key={t.ticketId}
                        type="button"
                        onClick={() => setActiveTicket(t)}
                        className={`px-3 py-1.5 border font-mono text-[11px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                          isCurrent
                            ? "border-arena-orange bg-arena-orange text-carbon-950 font-semibold"
                            : "border-white/15 bg-carbon-950 text-ink-secondary hover:text-ink-primary"
                        }`}
                      >
                        {t.game === "freefire" ? t.squadName : t.fullName} · {t.ticketId}
                      </button>
                    );
                  })}
                </div>
              )}

              <EntryTicket ticket={activeTicket} />
            </motion.div>
          ) : !isOpen ? (
            <motion.div
              key="closed-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="border border-white/12 bg-carbon-950 p-8 sm:p-10 text-center cut-tr"
            >
              <Lock className="mx-auto h-8 w-8 text-ink-muted mb-4" strokeWidth={1.75} />
              <h3 className="font-display text-3xl sm:text-4xl font-bold uppercase text-ink-primary">
                Registration Currently Closed
              </h3>
              <p className="mt-3 text-sm text-ink-secondary max-w-xl mx-auto">
                {registration.closedMessage}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="form-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* LEFT: Full In-Page Registration Form */}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="lg:col-span-8 border border-white/12 bg-carbon-950 p-6 sm:p-8 cut-tr space-y-6"
              >
                {/* Game Selector Tabs */}
                <div>
                  <div className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted mb-2.5">
                    01 · Select Tournament Title
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame("bgmi");
                        setError("");
                      }}
                      className={`flex items-center justify-between gap-3 border p-4 text-left transition-colors cursor-pointer ${
                        selectedGame === "bgmi"
                          ? "border-arena-orange bg-arena-orange/10"
                          : "border-white/12 bg-carbon-900/60 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Crosshair
                          className={`h-5 w-5 ${
                            selectedGame === "bgmi"
                              ? "text-arena-orange"
                              : "text-ink-muted"
                          }`}
                          strokeWidth={1.75}
                        />
                        <div>
                          <div className="font-display text-2xl font-bold uppercase leading-none text-ink-primary">
                            BGMI
                          </div>
                          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-secondary mt-1">
                            {bgmiEntryMode === "squad"
                              ? "4-Player Squad Roster"
                              : "Individual Student Entry"}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`h-4 w-4 border-2 flex items-center justify-center ${
                          selectedGame === "bgmi"
                            ? "border-arena-orange"
                            : "border-white/25"
                        }`}
                      >
                        {selectedGame === "bgmi" && (
                          <span className="h-2 w-2 bg-arena-orange" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGame("freefire");
                        setError("");
                      }}
                      className={`flex items-center justify-between gap-3 border p-4 text-left transition-colors cursor-pointer ${
                        selectedGame === "freefire"
                          ? "border-[#E03124] bg-[#E03124]/10"
                          : "border-white/12 bg-carbon-900/60 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Flame
                          className={`h-5 w-5 ${
                            selectedGame === "freefire"
                              ? "text-[#E03124]"
                              : "text-ink-muted"
                          }`}
                          strokeWidth={1.75}
                        />
                        <div>
                          <div className="font-display text-2xl font-bold uppercase leading-none text-ink-primary">
                            Free Fire
                          </div>
                          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-secondary mt-1">
                            4-Player Squad Roster
                          </div>
                        </div>
                      </div>
                      <span
                        className={`h-4 w-4 border-2 flex items-center justify-center ${
                          selectedGame === "freefire"
                            ? "border-[#E03124]"
                            : "border-white/25"
                        }`}
                      >
                        {selectedGame === "freefire" && (
                          <span className="h-2 w-2 bg-[#E03124]" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Primary Student / Captain Contact Details */}
                <div className="border-t border-white/10 pt-5">
                  <div className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted mb-4">
                    02 · {isSquadForm ? "Captain / IGL Details" : "Student Details"}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="reg-fullname" className={labelCls}>
                        {isSquadForm ? "Captain Full Name *" : "Full Name *"}
                      </label>
                      <input
                        id="reg-fullname"
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="e.g. Aarav Patel"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (isSquadForm) {
                            updatePlayer(0, "fullName", e.target.value);
                          }
                        }}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-collegeid" className={labelCls}>
                        College Roll / Student ID *
                      </label>
                      <input
                        id="reg-collegeid"
                        type="text"
                        required
                        placeholder="e.g. SVD2027-042"
                        value={collegeId}
                        onChange={(e) => setCollegeId(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-phone" className={labelCls}>
                        Mobile / WhatsApp Number *
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="10-digit number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-email" className={labelCls}>
                        Email Address *
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="student@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Game-Specific Fields */}
                {!isSquadForm ? (
                  <div className="border-t border-white/10 pt-5">
                    <div className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted mb-4">
                      03 · BGMI In-Game Profile
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="bgmi-ign" className={labelCls}>
                          In-Game Name (IGN) *
                        </label>
                        <input
                          id="bgmi-ign"
                          type="text"
                          required
                          placeholder="Exact BGMI username"
                          value={bgmiIgn}
                          onChange={(e) => setBgmiIgn(e.target.value)}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label htmlFor="bgmi-uid" className={labelCls}>
                          Numeric BGMI UID *
                        </label>
                        <input
                          id="bgmi-uid"
                          type="text"
                          required
                          inputMode="numeric"
                          placeholder="e.g. 5123456789"
                          value={bgmiUid}
                          onChange={(e) =>
                            setBgmiUid(e.target.value.replace(/\D/g, ""))
                          }
                          className={`${inputCls} font-mono tabular`}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-white/10 pt-5 space-y-5">
                    <div className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted">
                      03 · {selectedGame === "freefire" ? "Free Fire" : "BGMI"} Squad Info &amp; 4-Player Roster
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="ff-squad-name" className={labelCls}>
                          Squad Name *
                        </label>
                        <input
                          id="ff-squad-name"
                          type="text"
                          required
                          placeholder="e.g. Rajkot Strikers"
                          value={squadName}
                          onChange={(e) => setSquadName(e.target.value)}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label htmlFor="ff-squad-tag" className={labelCls}>
                          Squad Tag (Optional)
                        </label>
                        <input
                          id="ff-squad-tag"
                          type="text"
                          maxLength={6}
                          placeholder="e.g. RKT"
                          value={squadTag}
                          onChange={(e) => setSquadTag(e.target.value.toUpperCase())}
                          className={`${inputCls} font-mono uppercase`}
                        />
                      </div>
                    </div>

                    {/* 4 Active Squad Players */}
                    <div className="space-y-3">
                      {players.map((player, idx) => (
                        <div
                          key={idx}
                          className="border border-white/10 bg-carbon-900/50 p-4"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase text-[#FF7B6B]">
                              Player 0{idx + 1} {idx === 0 ? "(Captain / IGL)" : ""} *
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="text"
                              required
                              aria-label={`Player ${idx + 1} Full Name`}
                              placeholder="Full Name"
                              value={player.fullName}
                              onChange={(e) =>
                                updatePlayer(idx, "fullName", e.target.value)
                              }
                              className={inputCls}
                            />
                            <input
                              type="text"
                              required
                              aria-label={`Player ${idx + 1} In-Game Name`}
                              placeholder="Exact IGN"
                              value={player.ign}
                              onChange={(e) =>
                                updatePlayer(idx, "ign", e.target.value)
                              }
                              className={inputCls}
                            />
                            <input
                              type="text"
                              required
                              inputMode="numeric"
                              aria-label={`Player ${idx + 1} Free Fire UID`}
                              placeholder="Numeric UID"
                              value={player.uid}
                              onChange={(e) =>
                                updatePlayer(
                                  idx,
                                  "uid",
                                  e.target.value.replace(/\D/g, "")
                                )
                              }
                              className={`${inputCls} font-mono tabular`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Optional Substitute Toggle */}
                    <div className="border border-dashed border-white/15 bg-carbon-900/40">
                      <button
                        type="button"
                        onClick={() => setShowSub((v) => !v)}
                        className="flex w-full items-center justify-between px-4 py-3 text-left cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-secondary">
                          <UserPlus className="h-4 w-4 text-arena-orange" strokeWidth={1.75} />
                          Add Optional Substitute Player (5th Slot)
                        </span>
                        {showSub ? (
                          <ChevronUp className="h-4 w-4 text-ink-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-ink-muted" />
                        )}
                      </button>

                      {showSub && (
                        <div className="border-t border-white/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            aria-label="Substitute Full Name"
                            placeholder="Sub Full Name"
                            value={substitute.fullName}
                            onChange={(e) =>
                              setSubstitute((s) => ({
                                ...s,
                                fullName: e.target.value,
                              }))
                            }
                            className={inputCls}
                          />
                          <input
                            type="text"
                            aria-label="Substitute IGN"
                            placeholder="Sub Exact IGN"
                            value={substitute.ign}
                            onChange={(e) =>
                              setSubstitute((s) => ({ ...s, ign: e.target.value }))
                            }
                            className={inputCls}
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Substitute UID"
                            placeholder="Sub Numeric UID"
                            value={substitute.uid}
                            onChange={(e) =>
                              setSubstitute((s) => ({
                                ...s,
                                uid: e.target.value.replace(/\D/g, ""),
                              }))
                            }
                            className={`${inputCls} font-mono tabular`}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Rules Acceptance */}
                <label className="flex items-start gap-3 border border-white/10 bg-carbon-900/60 p-4 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptedRules}
                    onChange={(e) => setAcceptedRules(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#FF5A1F]"
                  />
                  <span className="text-xs leading-relaxed text-ink-secondary">
                    I confirm that all entered details are accurate, every participant is an eligible student carrying a valid college ID card, and we agree to the{" "}
                    <a
                      href="#rules"
                      className="text-arena-orange underline hover:text-arena-orange-hot"
                    >
                      tournament rules &amp; anti-cheating policy
                    </a>
                    .
                  </span>
                </label>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2.5 bg-arena-orange px-6 py-4 font-mono text-xs font-semibold tracking-[0.16em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot disabled:opacity-60 cut-btn cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                      Generating Your Scannable Ticket...
                    </>
                  ) : (
                    <>
                      <Ticket className="h-4 w-4" strokeWidth={2} />
                      Confirm Registration &amp; Generate Entry Ticket
                    </>
                  )}
                </button>
              </form>

              {/* RIGHT: How Entry Tickets Work + Quick Info */}
              <aside className="lg:col-span-4 space-y-5">
                <div className="border border-white/12 bg-carbon-950 p-6 cut-tr">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.18em] uppercase text-arena-orange mb-2">
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                    Instant Gate Pass
                  </div>
                  <h3 className="font-display text-3xl font-bold uppercase text-ink-primary">
                    How Entry Works
                  </h3>
                  <ol className="mt-4 space-y-4 text-sm text-ink-secondary">
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-arena-orange/15 border border-arena-orange/40 font-mono text-[11px] font-semibold text-arena-orange">
                        1
                      </span>
                      <span>
                        Complete the form for{" "}
                        <strong className="text-ink-primary">BGMI (Solo)</strong> or{" "}
                        <strong className="text-ink-primary">Free Fire (Squad)</strong> directly here.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-arena-orange/15 border border-arena-orange/40 font-mono text-[11px] font-semibold text-arena-orange">
                        2
                      </span>
                      <span>
                        Your unique <strong className="text-ink-primary">signed QR entry ticket</strong> is generated instantly and saved on your phone.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-arena-orange/15 border border-arena-orange/40 font-mono text-[11px] font-semibold text-arena-orange">
                        3
                      </span>
                      <span>
                        Download the PNG pass and present the QR code + valid college ID at the gate on{" "}
                        <strong className="text-ink-primary">02 January 2027</strong>.
                      </span>
                    </li>
                  </ol>
                </div>

                <div className="border border-white/12 bg-carbon-950 p-6 space-y-3">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted">
                    <Users className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                    Entry Requirements
                  </div>
                  <ul className="space-y-2 text-xs leading-relaxed text-ink-secondary">
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-arena-orange" />
                      <span>Duplicate entries for the same phone number, college ID, or squad name are automatically blocked per game.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-arena-orange" />
                      <span>Free Fire squads require 4 active unique UIDs (optional 5th substitute supported).</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-arena-orange" />
                      <span>Every QR pass links to a live server-verified check-in URL to prevent fake or edited screenshots.</span>
                    </li>
                  </ul>
                  <div className="border-t border-white/10 pt-3">
                    <a
                      href="/registrations"
                      className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted hover:text-arena-orange transition-colors"
                    >
                      All Registrations &amp; Check-In Console →
                    </a>
                  </div>
                </div>
              </aside>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
