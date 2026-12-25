"use client";

import React, { useEffect, useState } from "react";
import { Radio, Clock, CheckCircle2 } from "lucide-react";
import { EVENT_CONFIG, type EventLifecycleStatus } from "@/config/event";
import { getIstCountdown, pad2, type CountdownState } from "@/lib/time";

interface CountdownProps {
  compact?: boolean;
  onStatusChange?: (status: EventLifecycleStatus) => void;
}

const INITIAL_COUNTDOWN: CountdownState = {
  status: "upcoming",
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
  progressPercent: 0,
};

export function Countdown({ compact = false, onStatusChange }: CountdownProps) {
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<CountdownState>(INITIAL_COUNTDOWN);

  useEffect(() => {
    setMounted(true);

    const tick = () => {
      const next = getIstCountdown(
        EVENT_CONFIG.event.startIso,
        EVENT_CONFIG.event.endIso,
        Date.now()
      );
      setState(next);
      if (onStatusChange) {
        onStatusChange(next.status);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [onStatusChange]);

  const units = [
    { label: "DAYS", value: mounted ? pad2(state.days) : "--" },
    { label: "HOURS", value: mounted ? pad2(state.hours) : "--" },
    { label: "MINUTES", value: mounted ? pad2(state.minutes) : "--" },
    { label: "SECONDS", value: mounted ? pad2(state.seconds) : "--" },
  ];

  const statusMeta = {
    upcoming: {
      label: "UPCOMING",
      detail: "Tournament kicks off in IST",
      icon: Clock,
      badgeClass:
        "border-arena-orange/40 bg-arena-orange/10 text-arena-orange",
    },
    live: {
      label: "LIVE NOW",
      detail: "Event day in progress · Ends 05:00 PM IST",
      icon: Radio,
      badgeClass:
        "border-arena-orange bg-arena-orange text-carbon-950",
    },
    completed: {
      label: "COMPLETED",
      detail: "SEN BATTLE ARENA 2027 has concluded",
      icon: CheckCircle2,
      badgeClass:
        "border-white/20 bg-white/5 text-ink-secondary",
    },
  }[state.status];

  const StatusIcon = statusMeta.icon;

  if (compact) {
    return (
      <div
        className="w-full border border-white/10 bg-carbon-900/90 backdrop-blur-sm cut-tr"
        aria-live="polite"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase ${statusMeta.badgeClass}`}
          >
            <StatusIcon className="h-3 w-3" strokeWidth={2} />
            {statusMeta.label}
          </span>
          <span className="font-mono text-[10px] tracking-[0.16em] text-ink-muted uppercase">
            IST · UTC+05:30
          </span>
        </div>

        <div className="grid grid-cols-4 divide-x divide-white/10">
          {units.map((unit) => (
            <div key={unit.label} className="px-2 py-3 text-center">
              <div className="font-display text-3xl sm:text-4xl font-bold leading-none text-ink-primary tabular">
                {unit.value}
              </div>
              <div className="mt-1.5 font-mono text-[9.5px] tracking-[0.16em] text-ink-muted uppercase">
                {unit.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Tournament Countdown"
      className="relative border-y border-white/10 bg-carbon-900"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase ${statusMeta.badgeClass}`}
              >
                <StatusIcon className="h-3.5 w-3.5" strokeWidth={2} />
                {statusMeta.label}
              </span>
              <span className="font-mono text-xs tracking-[0.14em] text-ink-muted uppercase">
                {EVENT_CONFIG.event.timezoneLabel}
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-ink-secondary">
              {statusMeta.detail} ·{" "}
              <span className="text-ink-primary font-medium">
                {EVENT_CONFIG.event.dateDisplay}
              </span>{" "}
              ({EVENT_CONFIG.event.timeDisplay})
            </p>
          </div>

          <div
            className="grid grid-cols-4 border border-white/12 bg-carbon-950 divide-x divide-white/10 lg:min-w-[460px] cut-tr"
            aria-live="polite"
            aria-atomic="true"
          >
            {units.map((unit) => (
              <div
                key={unit.label}
                className="px-3 py-4 sm:px-5 sm:py-5 text-center"
              >
                <div className="font-display text-4xl sm:text-5xl font-bold leading-none text-ink-primary tabular">
                  {unit.value}
                </div>
                <div className="mt-2 font-mono text-[10px] tracking-[0.18em] text-ink-muted uppercase">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {state.status === "live" && (
          <div className="mt-6">
            <div className="flex items-center justify-between font-mono text-[11px] text-ink-secondary mb-2">
              <span>EVENT DAY PROGRESS</span>
              <span className="tabular text-arena-orange">{state.progressPercent}%</span>
            </div>
            <div className="h-1 w-full bg-carbon-800 overflow-hidden">
              <div
                className="h-full bg-arena-orange transition-transform duration-700 origin-left"
                style={{ transform: `scaleX(${state.progressPercent / 100})` }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
