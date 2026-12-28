"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Crosshair,
  Flame,
  ArrowUpRight,
  CalendarClock,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { SectionHeader } from "@/components/SectionHeader";

interface BattlegroundsProps {
  onSelectGame?: (gameId: GameId) => void;
}

const GAME_IMAGES: Record<GameId, { src: string; alt: string }> = {
  bgmi: {
    src: "/images/bgmi-panel.webp",
    alt: "Original tactical battleground operator overlooking an industrial airfield at dusk in warm orange lighting",
  },
  freefire: {
    src: "/images/freefire-panel.webp",
    alt: "Original competitive urban rooftop shooter artwork with crimson and molten orange lighting",
  },
};

export function Battlegrounds({ onSelectGame }: BattlegroundsProps) {
  const [focusedGame, setFocusedGame] = useState<GameId | null>(null);
  const gameOrder: GameId[] = ["bgmi", "freefire"];

  const jumpToSection = (sectionId: string, gameId: GameId) => {
    if (onSelectGame) onSelectGame(gameId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      id="games"
      className="relative bg-carbon-950 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="01"
          eyebrow="Featured Titles"
          title="Choose Your Battleground"
          description="Two mobile esports titles contested under one roof on 02 January 2027. Inspect rules, match formats, and schedules for each arena."
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {gameOrder.map((gameId, idx) => {
            const game = EVENT_CONFIG.games[gameId];
            const isBgmi = gameId === "bgmi";
            const Icon = isBgmi ? Crosshair : Flame;
            const img = GAME_IMAGES[gameId];
            const isHovered = focusedGame === gameId;

            return (
              <motion.article
                key={game.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.48,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onMouseEnter={() => setFocusedGame(gameId)}
                onMouseLeave={() => setFocusedGame(null)}
                onFocus={() => setFocusedGame(gameId)}
                className="group relative flex flex-col justify-between min-h-[500px] sm:min-h-[540px] border border-white/12 bg-carbon-900 overflow-hidden cut-tr transition-colors duration-300 hover:border-white/25"
              >
                {/* Original Key Artwork Backdrop */}
                <div className="absolute inset-0 overflow-hidden">
                  <img
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    className={`h-full w-full object-cover object-center transition-transform duration-700 ease-out ${
                      isHovered ? "scale-[1.04]" : "scale-100"
                    }`}
                  />
                  {/* Directional dark scrim so typography always passes high contrast */}
                  <div
                    className="absolute inset-0"
                    style={{
                      background: isBgmi
                        ? "linear-gradient(180deg, rgba(9,10,12,0.45) 0%, rgba(9,10,12,0.72) 48%, rgba(9,10,12,0.96) 100%)"
                        : "linear-gradient(180deg, rgba(9,10,12,0.42) 0%, rgba(16,8,8,0.74) 48%, rgba(9,10,12,0.96) 100%)",
                    }}
                  />
                  {/* Crisp top-edge directional accent bar */}
                  <div
                    className="absolute top-0 left-0 right-0 h-[3px] transition-opacity duration-300"
                    style={{
                      backgroundColor: game.accentHex,
                      opacity: isHovered ? 1 : 0.72,
                    }}
                  />
                </div>

                {/* Top Technical Metadata Row */}
                <div className="relative z-10 flex items-center justify-between gap-4 p-6 sm:p-7">
                  <div className="flex items-center gap-2.5 border border-white/15 bg-carbon-950/75 px-3 py-1.5 backdrop-blur-sm">
                    <Icon
                      className="h-4 w-4"
                      style={{ color: game.accentHex }}
                      strokeWidth={1.75}
                    />
                    <span className="font-mono text-[11px] font-medium tracking-[0.14em] uppercase text-ink-primary">
                      Arena 0{idx + 1}
                    </span>
                  </div>

                  <span className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-primary/80 bg-carbon-950/65 border border-white/10 px-2.5 py-1 backdrop-blur-sm">
                    {game.platform}
                  </span>
                </div>

                {/* Bottom Content Block */}
                <div className="relative z-10 flex flex-col gap-5 p-6 sm:p-8 pt-16">
                  <div>
                    <div
                      className="font-mono text-[11px] font-medium tracking-[0.18em] uppercase mb-2"
                      style={{ color: game.accentSoftHex }}
                    >
                      {game.publisherNote}
                    </div>
                    <h3 className="font-display text-5xl sm:text-6xl font-bold uppercase leading-[0.9] tracking-[0.01em] text-ink-primary">
                      {game.shortName}
                    </h3>
                    <p className="mt-2 font-display text-xl font-medium tracking-[0.03em] text-ink-primary/90">
                      {game.tagline}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary max-w-lg">
                      {game.overview}
                    </p>
                  </div>

                  {/* Specs Matrix */}
                  <div className="grid grid-cols-2 gap-px bg-white/10 border border-white/10">
                    {game.highlights.map((item) => (
                      <div
                        key={item.label}
                        className="bg-carbon-950/90 px-3.5 py-2.5"
                      >
                        <div className="font-mono text-[9.5px] tracking-[0.15em] uppercase text-ink-muted">
                          {item.label}
                        </div>
                        <div className="mt-0.5 text-[13px] font-medium text-ink-primary">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Direct Actions into Rules / Schedule / Leaderboard */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => jumpToSection("rules", gameId)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-carbon-950 transition-opacity hover:opacity-90 cut-btn-sm cursor-pointer"
                      style={{ backgroundColor: game.accentHex }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
                      {game.scoring ? "Rules & Scoring" : "Rules & Format"}
                    </button>

                    <button
                      type="button"
                      onClick={() => jumpToSection("schedule", gameId)}
                      className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950/80 px-3.5 py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-primary transition-colors hover:border-white/40 cut-btn-sm cursor-pointer"
                    >
                      <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Schedule
                    </button>

                    {game.scoring && (
                      <button
                        type="button"
                        onClick={() => jumpToSection("leaderboard", gameId)}
                        className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-950/60 px-3.5 py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-secondary transition-colors hover:text-ink-primary hover:border-white/35 cut-btn-sm cursor-pointer"
                      >
                        <Trophy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Standings
                        <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
