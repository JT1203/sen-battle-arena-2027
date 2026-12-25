"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, ExternalLink, Lock, Radio, Trophy } from "lucide-react";
import { EVENT_CONFIG, type EventLifecycleStatus } from "@/config/event";
import { getIstCountdown } from "@/lib/time";

export function MobileActionBar() {
  const [lifecycle, setLifecycle] = useState<EventLifecycleStatus>("upcoming");

  useEffect(() => {
    const update = () => {
      const next = getIstCountdown(
        EVENT_CONFIG.event.startIso,
        EVENT_CONFIG.event.endIso,
        Date.now()
      );
      setLifecycle(next.status);
    };
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const reg = EVENT_CONFIG.registration;
  const hasFormUrl =
    reg.googleFormUrl.startsWith("https://") ||
    reg.googleFormUrl.startsWith("http://");

  let label = "Registration Closed";
  let sublabel = "View event details";
  let href = "#registration";
  let external = false;
  let Icon: React.ElementType = Lock;
  let btnClass = "bg-carbon-800 border border-white/15 text-ink-primary";

  if (lifecycle === "completed") {
    label = "Final Leaderboard";
    sublabel = "Event completed";
    href = "#leaderboard";
    Icon = Trophy;
    btnClass = "bg-arena-orange text-carbon-950";
  } else if (lifecycle === "live") {
    label = "Live Standings";
    sublabel = "Event in progress";
    href = "#leaderboard";
    Icon = Radio;
    btnClass = "bg-arena-orange text-carbon-950";
  } else if (reg.status === "open") {
    label = "Get Entry Ticket";
    sublabel = "BGMI Solo · FF Squad";
    href = "#registration";
    external = false;
    Icon = ArrowRight;
    btnClass = "bg-arena-orange text-carbon-950";
  } else if (reg.status === "waitlist" && hasFormUrl) {
    label = "Join Waitlist";
    sublabel = "Individual form";
    href = reg.googleFormUrl;
    external = true;
    Icon = ExternalLink;
    btnClass = "bg-amber-400 text-carbon-950";
  } else if (reg.status === "upcoming") {
    label = "Registration Soon";
    sublabel = "Check status & rules";
    href = "#registration";
    Icon = ArrowRight;
    btnClass = "bg-carbon-800 border border-arena-orange/45 text-ink-primary";
  }

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-white/12 bg-carbon-950/95 backdrop-blur-md px-4 py-3"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted truncate">
            SEN Battle Arena · {EVENT_CONFIG.event.dateDisplay}
          </div>
          <div className="text-xs font-medium text-ink-primary truncate">
            {sublabel}
          </div>
        </div>

        <a
          href={href}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase cut-btn-sm transition-opacity active:opacity-85 ${btnClass}`}
        >
          <span>{label}</span>
          <Icon className="h-3.5 w-3.5" strokeWidth={2} />
        </a>
      </div>
    </div>
  );
}
