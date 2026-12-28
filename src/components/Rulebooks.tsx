"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileDown,
  ShieldAlert,
  Smartphone,
  Scale,
  Ban,
  Users,
  Layers,
  Crosshair,
  Flame,
  Info,
} from "lucide-react";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { formatPlacementScale } from "@/lib/scoring";
import { useTournamentState } from "@/lib/useTournamentState";
import { SectionHeader } from "@/components/SectionHeader";

interface RulebooksProps {
  activeGame: GameId;
  onGameChange: (gameId: GameId) => void;
}

const RULE_ICONS: Record<string, React.ElementType> = {
  eligibility: Users,
  format: Layers,
  devices: Smartphone,
  fairplay: Scale,
  anticheat: ShieldAlert,
  disqualification: Ban,
};

export function Rulebooks({ activeGame, onGameChange }: RulebooksProps) {
  const liveState = useTournamentState();
  const game = EVENT_CONFIG.games[activeGame];
  const activeScoring =
    activeGame === "freefire"
      ? liveState?.freefireScoring ?? game.scoring
      : game.scoring;
  const placementScale = activeScoring ? formatPlacementScale(activeScoring) : [];
  const [openSectionId, setOpenSectionId] = useState<string>("eligibility");

  const tabs: { id: GameId; label: string; icon: React.ElementType }[] = [
    { id: "bgmi", label: "BGMI Rulebook", icon: Crosshair },
    { id: "freefire", label: "Free Fire Rulebook", icon: Flame },
  ];

  return (
    <section
      id="rules"
      className="relative bg-carbon-900 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="04"
          eyebrow="Official Guidelines"
          title="Rules & Regulations"
          description="Separate competitive rulebooks for BGMI (4v4 TDM) and Free Fire covering eligibility, device rules, anti-cheating standards, and scoring."
          rightSlot={
            <a
              href={game.pdfPath}
              download={game.pdfFileName}
              className="inline-flex items-center gap-2 border border-white/20 bg-carbon-950 px-5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cut-btn-sm"
            >
              <FileDown className="h-4 w-4 text-arena-orange" strokeWidth={1.75} />
              Download {game.shortName} PDF
            </a>
          }
        />

        {/* Game Rulebook Tabs */}
        <div
          role="tablist"
          aria-label="Select game rulebook"
          className="grid grid-cols-2 border border-white/12 bg-carbon-950 mb-8"
        >
          {tabs.map((tab) => {
            const isActive = activeGame === tab.id;
            const tabGame = EVENT_CONFIG.games[tab.id];
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  onGameChange(tab.id);
                  setOpenSectionId("eligibility");
                }}
                className={`relative flex items-center justify-center gap-2.5 py-4 px-4 font-display text-xl sm:text-2xl font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer ${
                  isActive
                    ? "text-ink-primary bg-carbon-900"
                    : "text-ink-muted hover:text-ink-secondary"
                }`}
              >
                <Icon
                  className="h-5 w-5"
                  style={{ color: isActive ? tabGame.accentHex : undefined }}
                  strokeWidth={1.75}
                />
                <span>{tab.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="rules-tab-indicator"
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute bottom-0 left-0 right-0 h-[3px]"
                    style={{ backgroundColor: tabGame.accentHex }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Rulebook Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeGame}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Left: Rule Sections Accordion/List */}
            <div className="lg:col-span-7 space-y-3">
              {game.rules.map((section, idx) => {
                const Icon = RULE_ICONS[section.id] || ShieldAlert;
                const isExpanded = openSectionId === section.id;

                return (
                  <div
                    key={section.id}
                    className={`border transition-colors ${
                      isExpanded
                        ? "border-white/25 bg-carbon-950"
                        : "border-white/10 bg-carbon-950/60 hover:border-white/20"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSectionId(isExpanded ? "" : section.id)
                      }
                      aria-expanded={isExpanded}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="font-mono text-[11px] text-ink-muted tabular">
                          0{idx + 1}
                        </span>
                        <Icon
                          className="h-4 w-4 shrink-0"
                          style={{ color: isExpanded ? game.accentHex : "#A9B0BC" }}
                          strokeWidth={1.75}
                        />
                        <span className="font-display text-2xl font-bold uppercase tracking-[0.02em] text-ink-primary">
                          {section.title}
                        </span>
                      </div>
                      <span
                        className="font-mono text-lg leading-none text-ink-secondary"
                        aria-hidden="true"
                      >
                        {isExpanded ? "−" : "+"}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <ul className="border-t border-white/[0.08] px-5 py-4 space-y-2.5">
                            {section.items.map((item, i) => (
                              <li
                                key={i}
                                className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
                              >
                                <span
                                  className="mt-2 h-1.5 w-1.5 shrink-0"
                                  style={{ backgroundColor: game.accentHex }}
                                  aria-hidden="true"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Right: Scoring Matrix (when applicable) or TDM Format Card & PDF Card */}
            <aside className="lg:col-span-5 space-y-5">
              {activeScoring ? (
                <div className="border border-white/12 bg-carbon-950 p-6 cut-tr">
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <div
                        className="font-mono text-[10.5px] tracking-[0.18em] uppercase"
                        style={{ color: game.accentSoftHex }}
                      >
                        Point System
                      </div>
                      <h3 className="font-display text-3xl font-bold uppercase text-ink-primary mt-0.5">
                        {game.shortName} Scoring
                      </h3>
                    </div>
                    <div className="border border-white/12 bg-carbon-900 px-3 py-2 text-right">
                      <div className="font-mono text-[9.5px] tracking-[0.14em] uppercase text-ink-muted">
                        Per Elim
                      </div>
                      <div
                        className="font-display text-2xl font-bold leading-none tabular mt-0.5"
                        style={{ color: game.accentHex }}
                      >
                        +{activeScoring.eliminationPoint} PT
                      </div>
                    </div>
                  </div>

                  {/* Placement Points Table */}
                  <div className="mt-4">
                    <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted mb-2.5">
                      Placement Points Matrix
                    </div>
                    <div className="grid grid-cols-4 gap-px bg-white/10 border border-white/10">
                      {placementScale.map(({ rank, points }) => (
                        <div
                          key={rank}
                          className="bg-carbon-900 px-2.5 py-2.5 text-center"
                        >
                          <div className="font-mono text-[10px] text-ink-muted tabular">
                            #{rank}
                          </div>
                          <div
                            className="font-display text-xl font-bold leading-tight tabular mt-0.5"
                            style={{
                              color: rank <= 3 ? game.accentSoftHex : "#F4F5F7",
                            }}
                          >
                            {points}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tie-Breakers */}
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted mb-3">
                      Tie-Breaker Priority
                    </div>
                    <ol className="space-y-2">
                      {activeScoring.tieBreakers.map((tb, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-[13px] text-ink-secondary"
                        >
                          <span className="font-mono text-[11px] font-semibold text-arena-orange tabular mt-0.5">
                            {i + 1}.
                          </span>
                          <span>{tb}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="mt-5 flex items-start gap-2.5 border border-white/10 bg-carbon-900/70 p-3 text-xs leading-relaxed text-ink-muted">
                    <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-arena-orange" strokeWidth={1.75} />
                    <span>{activeScoring.note}</span>
                  </div>
                </div>
              ) : (
                <div className="border border-white/12 bg-carbon-950 p-6 cut-tr">
                  <div className="border-b border-white/10 pb-4">
                    <div
                      className="font-mono text-[10.5px] tracking-[0.18em] uppercase"
                      style={{ color: game.accentSoftHex }}
                    >
                      Match Format
                    </div>
                    <h3 className="font-display text-3xl font-bold uppercase text-ink-primary mt-0.5">
                      {game.shortName} TDM Format
                    </h3>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-px bg-white/10 border border-white/10">
                    {game.highlights.map((item) => (
                      <div key={item.label} className="bg-carbon-900 px-3 py-3">
                        <div className="font-mono text-[9.5px] tracking-[0.14em] uppercase text-ink-muted">
                          {item.label}
                        </div>
                        <div className="mt-0.5 text-[13px] font-medium text-ink-primary">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex items-start gap-2.5 border border-white/10 bg-carbon-900/70 p-3 text-xs leading-relaxed text-ink-muted">
                    <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-arena-orange" strokeWidth={1.75} />
                    <span>
                      BGMI is played in 4v4 Team Deathmatch (TDM) format only, so battle royale placement and elimination scoring do not apply.
                    </span>
                  </div>
                </div>
              )}

              {/* Download PDF Box */}
              <div className="border border-white/12 bg-carbon-950 p-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-ink-muted">
                    Rulebook Document
                  </div>
                  <div className="text-sm font-medium text-ink-primary truncate mt-0.5">
                    {game.pdfFileName}
                  </div>
                  <div className="text-[11px] text-ink-secondary mt-0.5">
                    {game.pdfStatus}
                  </div>
                </div>
                <a
                  href={game.pdfPath}
                  download={game.pdfFileName}
                  className="shrink-0 inline-flex items-center justify-center h-11 w-11 bg-arena-orange text-carbon-950 transition-colors hover:bg-arena-orange-hot cut-btn-sm"
                  aria-label={`Download ${game.shortName} rulebook PDF`}
                >
                  <FileDown className="h-5 w-5" strokeWidth={2} />
                </a>
              </div>
            </aside>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
