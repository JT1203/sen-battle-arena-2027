"use client";

import React, { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Download,
  Printer,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  MapPin,
  Ticket,
  Crosshair,
  Flame,
  ExternalLink,
  Share2,
} from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { buildVerifyUrl, type PublicTicketView } from "@/lib/tickets";
import { formatIstTimestamp } from "@/lib/time";

interface EntryTicketProps {
  ticket: PublicTicketView;
  origin?: string;
}

export function EntryTicket({ ticket, origin }: RequestLikeProps & EntryTicketProps) {
  const qrWrapRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const resolvedOrigin =
    origin ||
    (typeof window !== "undefined" ? window.location.origin : EVENT_CONFIG.siteUrl);

  const verifyUrl = buildVerifyUrl(resolvedOrigin, ticket.ticketId, ticket.verifyCode);
  const isFreeFire = ticket.game === "freefire";
  const isSquad = ticket.entryType === "squad" || Boolean(ticket.players?.length);
  const accent = isFreeFire ? "#E03124" : "#FF5A1F";

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const svgEl = qrWrapRef.current?.querySelector("svg");
      if (!svgEl) return;

      const svgData = new XMLSerializer().serializeToString(svgEl);
      const qrBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
      const qrBlobUrl = URL.createObjectURL(qrBlob);

      const loadImage = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      const qrImg = await loadImage(qrBlobUrl);
      URL.revokeObjectURL(qrBlobUrl);

      let trophyImg: HTMLImageElement | null = null;
      try {
        trophyImg = await loadImage("/images/sen-trophy.webp");
      } catch {
        trophyImg = null;
      }

      const canvas = document.createElement("canvas");
      const width = 1080;
      const height = 1480;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Carbon background
      ctx.fillStyle = "#090A0C";
      ctx.fillRect(0, 0, width, height);

      // Subtle border frame
      ctx.strokeStyle = "#252A34";
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, width - 72, height - 72);

      // Top accent stripe
      ctx.fillStyle = accent;
      ctx.fillRect(36, 36, width - 72, 14);

      // Presenter header
      ctx.fillStyle = "#A9B0BC";
      ctx.font = "600 22px monospace";
      ctx.fillText("SARVODAYA COLLEGE, RAJKOT  ·  OFFICIAL ENTRY PASS", 80, 114);

      // Trophy thumbnail
      if (trophyImg) {
        ctx.drawImage(trophyImg, width - 250, 74, 170, 170);
      }

      // Event Title
      ctx.fillStyle = "#FF5A1F";
      ctx.font = "700 84px sans-serif";
      ctx.fillText("SEN BATTLE", 80, 210);
      ctx.fillStyle = "#F4F5F7";
      ctx.font = "700 62px sans-serif";
      ctx.fillText("ARENA 2027", 80, 274);

      // Game badge pill
      ctx.fillStyle = accent;
      ctx.fillRect(80, 308, isFreeFire ? 350 : 320, 46);
      ctx.fillStyle = "#090A0C";
      ctx.font = "700 22px monospace";
      ctx.fillText(
        isFreeFire ? "FREE FIRE · 4-PLAYER SQUAD" : "BGMI · 4-PLAYER SQUAD",
        98,
        339
      );

      // Divider
      ctx.strokeStyle = "#252A34";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(80, 392);
      ctx.lineTo(width - 80, 392);
      ctx.stroke();

      // Primary Holder / Squad block
      ctx.fillStyle = "#6E7685";
      ctx.font = "600 18px monospace";
      ctx.fillText(isSquad ? "SQUAD NAME" : "REGISTERED PLAYER", 80, 434);
      ctx.fillStyle = "#F4F5F7";
      ctx.font = "700 50px sans-serif";
      const mainTitle = isSquad
        ? `${ticket.squadName || "Squad"}${ticket.squadTag ? ` [${ticket.squadTag}]` : ""}`
        : ticket.fullName;
      ctx.fillText(mainTitle.slice(0, 28), 80, 490);

      // Secondary metadata
      ctx.font = "500 24px sans-serif";
      ctx.fillStyle = "#A9B0BC";
      if (isSquad) {
        ctx.fillText(
          `Captain / IGL: ${ticket.fullName}  ·  ID: ${ticket.collegeId}`,
          80,
          534
        );
        let yPos = 588;
        ctx.fillStyle = "#6E7685";
        ctx.font = "600 18px monospace";
        ctx.fillText("VERIFIED SQUAD ROSTER", 80, yPos);
        yPos += 36;
        (ticket.players || []).forEach((p, idx) => {
          ctx.fillStyle = "#F4F5F7";
          ctx.font = "600 24px monospace";
          ctx.fillText(
            `0${idx + 1}. ${p.ign}  —  ${p.fullName} (UID: ${p.uid})`.slice(0, 52),
            80,
            yPos
          );
          yPos += 38;
        });
        if (ticket.substitute) {
          ctx.fillStyle = "#A9B0BC";
          ctx.font = "500 21px monospace";
          ctx.fillText(
            `SUB. ${ticket.substitute.ign}  —  ${ticket.substitute.fullName} (UID: ${ticket.substitute.uid})`.slice(0, 54),
            80,
            yPos
          );
        }
      } else {
        ctx.fillText(
          `College ID: ${ticket.collegeId}  ·  Phone: ${ticket.phoneMasked}`,
          80,
          542
        );
        ctx.fillStyle = "#F4F5F7";
        ctx.font = "600 28px monospace";
        ctx.fillText(`IGN: ${ticket.ign || "-"}`, 80, 616);
        ctx.fillText(`BGMI UID: ${ticket.uid || "-"}`, 80, 662);
      }

      // Dashed perforation line
      ctx.save();
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = "#343B48";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(60, 796);
      ctx.lineTo(width - 60, 796);
      ctx.stroke();
      ctx.restore();

      // White QR container
      const qrBoxSize = 420;
      const qrX = (width - qrBoxSize) / 2;
      const qrY = 842;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(qrX, qrY, qrBoxSize, qrBoxSize);
      ctx.drawImage(qrImg, qrX + 26, qrY + 26, qrBoxSize - 52, qrBoxSize - 52);

      // Ticket ID & Security Code
      ctx.textAlign = "center";
      ctx.fillStyle = "#F4F5F7";
      ctx.font = "700 40px monospace";
      ctx.fillText(ticket.ticketId, width / 2, 1322);

      ctx.fillStyle = accent;
      ctx.font = "600 20px monospace";
      ctx.fillText(
        `SIG: ${ticket.verifyCode}  ·  SCAN AT CAMPUS GATE`,
        width / 2,
        1360
      );

      ctx.fillStyle = "#6E7685";
      ctx.font = "500 20px sans-serif";
      ctx.fillText(
        "Saturday, 02 January 2027 · 09:00 AM – 05:00 PM IST · Sarvodaya Group of College, Rajkot",
        width / 2,
        1406
      );

      const link = document.createElement("a");
      link.download = `${ticket.ticketId}-SEN-Arena-2027.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Printable Official Pass */}
      <article
        id={`ticket-pass-${ticket.ticketId}`}
        className="print-ticket relative border border-white/15 bg-carbon-950 overflow-hidden cut-tr-bl"
      >
        {/* Top Accent Rail */}
        <div
          className="h-1.5 w-full"
          style={{ backgroundColor: accent }}
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT: Main Entry Details */}
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              {/* Header row */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/images/sen-trophy.webp"
                    alt="SEN Battle Arena Trophy"
                    width={56}
                    height={56}
                    className="h-14 w-14 object-contain shrink-0"
                  />
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-ink-muted">
                      Sarvodaya College, Rajkot
                    </div>
                    <h4 className="font-display text-3xl font-bold uppercase leading-none text-ink-primary mt-0.5">
                      SEN <span className="text-arena-orange">BATTLE ARENA</span> 2027
                    </h4>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase ${
                    ticket.checkedIn
                      ? "border-amber-400/45 bg-amber-400/12 text-amber-300"
                      : "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                  {ticket.checkedIn ? "Checked In" : "Valid For Entry"}
                </span>
              </div>

              {/* Game + Holder Name */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10.5px] font-bold tracking-[0.14em] uppercase text-carbon-950"
                  style={{ backgroundColor: accent }}
                >
                  {isFreeFire ? (
                    <Flame className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Crosshair className="h-3.5 w-3.5" strokeWidth={2} />
                  )}
                  {isFreeFire ? "Free Fire · 4-Player Squad" : "BGMI · 4-Player Squad"}
                </span>
                <span className="font-mono text-[11px] text-ink-secondary tabular">
                  ID: {ticket.ticketId}
                </span>
              </div>

              <div className="mt-4">
                <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted">
                  {isSquad ? "Registered Squad" : "Registered Student"}
                </div>
                <div className="font-display text-4xl sm:text-5xl font-bold uppercase leading-[0.95] text-ink-primary mt-1">
                  {isSquad
                    ? ticket.squadName
                    : ticket.fullName}
                  {isSquad && ticket.squadTag && (
                    <span className="ml-2.5 text-2xl sm:text-3xl text-arena-orange">
                      [{ticket.squadTag}]
                    </span>
                  )}
                </div>
              </div>

              {/* Info Grid */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="border border-white/10 bg-carbon-900/75 px-3.5 py-2.5">
                  <div className="font-mono text-[9.5px] tracking-[0.15em] uppercase text-ink-muted">
                    {isSquad ? "Captain / IGL" : "College Roll / ID"}
                  </div>
                  <div className="font-medium text-ink-primary mt-0.5">
                    {isSquad ? ticket.fullName : ticket.collegeId}
                  </div>
                </div>
                <div className="border border-white/10 bg-carbon-900/75 px-3.5 py-2.5">
                  <div className="font-mono text-[9.5px] tracking-[0.15em] uppercase text-ink-muted">
                    {isSquad ? "Captain College ID" : "In-Game Name (IGN)"}
                  </div>
                  <div className="font-medium text-ink-primary mt-0.5">
                    {isSquad ? ticket.collegeId : ticket.ign}
                  </div>
                </div>
                {!isSquad && (
                  <>
                    <div className="border border-white/10 bg-carbon-900/75 px-3.5 py-2.5">
                      <div className="font-mono text-[9.5px] tracking-[0.15em] uppercase text-ink-muted">
                        BGMI UID
                      </div>
                      <div className="font-mono font-medium text-ink-primary tabular mt-0.5">
                        {ticket.uid}
                      </div>
                    </div>
                    <div className="border border-white/10 bg-carbon-900/75 px-3.5 py-2.5">
                      <div className="font-mono text-[9.5px] tracking-[0.15em] uppercase text-ink-muted">
                        Contact
                      </div>
                      <div className="font-mono font-medium text-ink-primary tabular mt-0.5">
                        {ticket.phoneMasked}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Squad Roster Breakdown */}
              {isSquad && ticket.players && ticket.players.length > 0 && (
                <div className="mt-5 border border-white/10 bg-carbon-900/60 p-4">
                  <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted mb-2.5">
                    Squad Roster (4 Active{ticket.substitute ? " + 1 Sub" : ""})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ticket.players.map((p, i) => (
                      <div
                        key={p.uid}
                        className="flex items-center justify-between gap-2 border border-white/[0.08] bg-carbon-950 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-ink-muted mr-1.5">
                            0{i + 1}.
                          </span>
                          <span className="font-medium text-ink-primary">{p.ign}</span>
                          <span className="block text-[11px] text-ink-secondary truncate pl-5">
                            {p.fullName}
                          </span>
                        </div>
                        <span className="font-mono text-[10.5px] text-ink-muted tabular shrink-0">
                          {p.uid}
                        </span>
                      </div>
                    ))}
                  </div>
                  {ticket.substitute && (
                    <div className="mt-2 border border-dashed border-white/15 bg-carbon-950 px-3 py-2 text-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase text-arena-orange mr-1.5">
                          SUB
                        </span>
                        <span className="font-medium text-ink-primary">
                          {ticket.substitute.ign}
                        </span>
                        <span className="text-ink-secondary ml-1.5">
                          ({ticket.substitute.fullName})
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-ink-muted tabular">
                        {ticket.substitute.uid}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Event Metadata Strip */}
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/10 pt-4 font-mono text-[11px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                {EVENT_CONFIG.event.dateDisplay} · 09:00 AM – 05:00 PM IST
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                Sarvodaya Group of College, Rajkot
              </span>
            </div>
          </div>

          {/* RIGHT: Perforated Scannable QR Stub */}
          <div className="lg:col-span-4 relative border-t lg:border-t-0 lg:border-l border-dashed border-white/20 bg-carbon-900 p-6 sm:p-8 flex flex-col items-center justify-between gap-5">
            {/* Notch cutouts on desktop */}
            <span
              aria-hidden="true"
              className="hidden lg:block absolute -top-3 -left-3 h-6 w-6 rounded-full bg-carbon-900 border border-white/15"
            />
            <span
              aria-hidden="true"
              className="hidden lg:block absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-carbon-900 border border-white/15"
            />

            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.16em] uppercase text-arena-orange">
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.75} />
                Gate Entry QR
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                Show this QR code and your college ID at entry.
              </p>
            </div>

            <div
              ref={qrWrapRef}
              className="bg-white p-4 border-2 border-white shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
            >
              <QRCodeSVG
                value={verifyUrl}
                size={180}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#090A0C"
                title={`Entry QR for ${ticket.ticketId}`}
              />
            </div>

            <div className="w-full text-center space-y-1">
              <div className="font-mono text-base font-bold tracking-[0.12em] text-ink-primary tabular">
                {ticket.ticketId}
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2} />
                Verify Code: {ticket.verifyCode}
              </div>
              {ticket.checkedInAt && (
                <div className="font-mono text-[10px] text-amber-300 mt-1">
                  Checked in: {formatIstTimestamp(ticket.checkedInAt)}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>

      {/* Action Buttons (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={downloading}
          className="inline-flex items-center gap-2 bg-arena-orange px-5 py-3 font-mono text-xs font-semibold tracking-[0.14em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
        >
          <Download className="h-4 w-4" strokeWidth={2} />
          {downloading ? "Preparing PNG..." : "Download Ticket (PNG)"}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 border border-white/20 bg-carbon-900 px-5 py-3 font-mono text-xs font-medium tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cut-btn-sm cursor-pointer"
        >
          <Printer className="h-4 w-4" strokeWidth={1.75} />
          Print / Save PDF
        </button>

        <a
          href={verifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border border-white/15 px-4 py-3 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-secondary transition-colors hover:text-ink-primary hover:border-white/30 cut-btn-sm"
        >
          Open Verify Page
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
        </a>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(
            `I registered for ${EVENT_CONFIG.event.name} (${isFreeFire ? "Free Fire" : "BGMI"}: ${ticket.squadName || ticket.ign || ticket.fullName})!\nTicket ID: ${ticket.ticketId}\nDate: ${EVENT_CONFIG.event.dateDisplay} · ${EVENT_CONFIG.event.timeDisplay}\nVenue: ${EVENT_CONFIG.venue.collegeName}, Rajkot\nJoin or check details: ${resolvedOrigin}`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border border-emerald-500/40 bg-emerald-500/12 px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-emerald-300 transition-colors hover:bg-emerald-500/20 cut-btn-sm"
        >
          <Share2 className="h-3.5 w-3.5" strokeWidth={2} />
          Share on WhatsApp
        </a>
      </div>
    </div>
  );
}

interface RequestLikeProps {
  origin?: string;
}
