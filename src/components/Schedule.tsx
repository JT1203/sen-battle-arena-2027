"use client";

import React from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, Info, CheckCircle2, Radio, CircleDashed } from "lucide-react";
import { EVENT_CONFIG, type GameId, type MatchStatus } from "@/config/event";
import { SectionHeader } from "@/components/SectionHeader";

type ScheduleFilter = "all" | GameId;

interface ScheduleProps {
  activeFilter: ScheduleFilter;
  onFilterChange: (filter: ScheduleFilter) => void;
}

const FILTER_OPTIONS: { id: ScheduleFilter; label: string }[] = [
  { id: "all", label: "All Events" },
  { id: "bgmi", label: "BGMI" },
  { id: "freefire", label: "Free Fire" },
];

export function Schedule({ activeFilter, onFilterChange }: ScheduleProps) {
  const filteredItems = EVENT_CONFIG.schedule.filter((item) => {
    if (activeFilter === "all") return true;
    return item.game === "all" || item.game === activeFilter;
  });

  const renderStatus = (status: MatchStatus) => {
    const map = {
      confirmed: {
        label: "Confirmed Window",
        icon: CheckCircle2,
        cls: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
      },
      live: {
        label: "Live Now",
        icon: Radio,
        cls: "border-arena-orange bg-arena-orange text-carbon-950",
      },
      completed: {
        label: "Completed",
        icon: CheckCircle2,
        cls: "border-white/20 bg-white/5 text-ink-secondary",
      },
      tba: {
        label: "Timing TBA",
        icon: CircleDashed,
        cls: "border-white/15 bg-white/[0.04] text-ink-secondary",
      },
    }[status];
    const Icon = map.icon;
    return (
      <span
        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase ${map.cls}`}
      >
        <Icon className="h-3 w-3" strokeWidth={2} />
        {map.label}
      </span>
    );
  };

  return (
    <section
      id="schedule"
      className="relative bg-carbon-950 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="03"
          eyebrow="Tournament Timeline"
          title="Match Schedule"
          description="Official event-day timeline for Saturday, 02 January 2027. Only verified timings are published."
          rightSlot={
            <div
              role="tablist"
              aria-label="Filter schedule by game"
              className="inline-flex border border-white/15 bg-carbon-900 p-1"
            >
              {FILTER_OPTIONS.map((opt) => {
                const isActive = activeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onFilterChange(opt.id)}
                    className={`relative px-4 py-2 font-mono text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                      isActive
                        ? "text-carbon-950"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="schedule-filter-pill"
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 bg-arena-orange"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          }
        />

        {/* Honesty Banner */}
        <div className="mb-8 flex items-start gap-3 border border-white/12 border-l-2 border-l-arena-orange bg-carbon-900/75 p-4 text-sm text-ink-secondary">
          <Info className="h-4 w-4 text-arena-orange shrink-0 mt-0.5" strokeWidth={1.75} />
          <p>{EVENT_CONFIG.scheduleNotice}</p>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Vertical rail on desktop */}
          <div
            className="hidden md:block absolute left-[184px] top-0 bottom-0 w-px bg-white/12"
            aria-hidden="true"
          />

          <div className="space-y-4">
            {filteredItems.map((item, idx) => {
              const gameLabel =
                item.game === "all"
                  ? "ALL TITLES"
                  : EVENT_CONFIG.games[item.game].shortName;
              const gameAccent =
                item.game === "freefire" ? "#E03124" : "#FF5A1F";

              return (
                <motion.article
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.35,
                    delay: idx * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="grid grid-cols-1 md:grid-cols-[164px_40px_1fr] gap-3 md:gap-0 items-start"
                >
                  {/* Time Column */}
                  <div className="md:pr-5 md:pt-5 md:text-right">
                    <div className="inline-flex md:flex items-center md:justify-end gap-1.5 font-mono text-xs font-medium text-ink-primary tabular">
                      <Clock className="h-3.5 w-3.5 text-arena-orange md:hidden" strokeWidth={1.75} />
                      <span>{item.isConfirmed ? "09:00 AM" : "TBA"}</span>
                    </div>
                    <div className="font-mono text-[10.5px] text-ink-muted tabular mt-0.5">
                      {item.isConfirmed ? "to 12:00 PM IST" : "On Event Day"}
                    </div>
                  </div>

                  {/* Rail Node */}
                  <div className="hidden md:flex justify-center pt-6">
                    <span
                      className="h-3 w-3 rotate-45 border-2 bg-carbon-950"
                      style={{
                        borderColor: item.isConfirmed ? "#34D399" : gameAccent,
                      }}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Match Card */}
                  <div
                    className={`border p-5 sm:p-6 transition-colors cut-tr ${
                      item.isConfirmed
                        ? "border-emerald-500/25 bg-carbon-900"
                        : "border-white/10 bg-carbon-900/55 hover:border-white/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className="font-mono text-[10px] font-semibold tracking-[0.16em] uppercase px-2 py-0.5 border border-white/12 bg-carbon-950"
                          style={{ color: item.isConfirmed ? "#34D399" : gameAccent }}
                        >
                          {gameLabel}
                        </span>
                        <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted">
                          {item.stage}
                        </span>
                      </div>
                      {renderStatus(item.status)}
                    </div>

                    <h3 className="mt-3 font-display text-2xl sm:text-3xl font-bold uppercase text-ink-primary">
                      {item.title}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-ink-secondary tabular">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                        {EVENT_CONFIG.event.dateDisplay}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                        {item.timeRange}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary border-t border-white/[0.06] pt-3">
                      <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-ink-muted mr-2">
                        Reporting:
                      </span>
                      {item.reportingNote}
                    </p>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
