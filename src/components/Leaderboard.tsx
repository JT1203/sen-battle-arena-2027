"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Flame, Info, ShieldCheck } from "lucide-react";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { computeLeaderboard, formatPlacementScale } from "@/lib/scoring";
import { formatIstTimestamp } from "@/lib/time";
import { useTournamentState } from "@/lib/useTournamentState";
import { SectionHeader } from "@/components/SectionHeader";

interface LeaderboardProps {
  activeGame: GameId;
  onGameChange: (gameId: GameId) => void;
}

export function Leaderboard(_props: LeaderboardProps) {
  const state = useTournamentState();
  const liveEntries =
    state?.leaderboard?.entries ?? EVENT_CONFIG.leaderboard.entries;
  const lastUpdatedIso =
    state?.leaderboard?.lastUpdatedIso ?? EVENT_CONFIG.leaderboard.lastUpdatedIso;

  const scoredGameId: GameId = "freefire";
  const game = EVENT_CONFIG.games[scoredGameId];
  const scoring = state?.freefireScoring ?? game.scoring!;
  const rows = computeLeaderboard(scoredGameId, liveEntries[scoredGameId], scoring);
  const matchCount =
    state?.freefireMatches?.length ??
    rows.reduce((max, r) => Math.max(max, r.matchesPlayed), 0);
  const topThree = rows.slice(0, 3);
  const hasResults = rows.length > 0;
  const placementScale = formatPlacementScale(scoring);

  const getRankStyle = (rank: number) => {
    if (rank === 1) {
      return {
        border: "border-[#F5B041]/55",
        badge: "bg-[#F5B041] text-carbon-950",
        label: "1ST PLACE",
        text: "text-[#F5B041]",
      };
    }
    if (rank === 2) {
      return {
        border: "border-[#C0C7D1]/45",
        badge: "bg-[#C0C7D1] text-carbon-950",
        label: "2ND PLACE",
        text: "text-[#C0C7D1]",
      };
    }
    return {
      border: "border-[#CD7F45]/45",
      badge: "bg-[#CD7F45] text-carbon-950",
      label: "3RD PLACE",
      text: "text-[#CD7F45]",
    };
  };

  return (
    <section
      id="leaderboard"
      className="relative bg-carbon-950 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="05"
          eyebrow="Official Standings"
          title="Dynamic Leaderboard"
          description="Live Free Fire standings calculated automatically from match-by-match placement and elimination points. BGMI uses 4v4 TDM format."
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 border border-white/15 bg-carbon-900 px-3.5 py-2 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-primary tabular">
                <span className="text-arena-orange">{matchCount}</span>
                <span>{matchCount === 1 ? "Match" : "Matches"}</span>
              </div>
              <div className="inline-flex items-center gap-2 border border-white/15 bg-carbon-900 px-3.5 py-2 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-primary tabular">
                <span className="text-emerald-400">{rows.length}</span>
                <span>{rows.length === 1 ? "Team" : "Teams"}</span>
              </div>
              <div className="inline-flex items-center gap-2 border border-white/15 bg-carbon-900 px-3.5 py-2 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-primary">
                <Flame
                  className="h-3.5 w-3.5"
                  style={{ color: game.accentHex }}
                  strokeWidth={2}
                />
                <span>{game.shortName}</span>
              </div>
            </div>
          }
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={scoredGameId}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Meta bar */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-carbon-900/75 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-ink-secondary">
                <ShieldCheck className="h-4 w-4 text-arena-orange shrink-0" strokeWidth={1.75} />
                <span>
                  {game.shortName} formula:{" "}
                  <strong className="font-mono text-ink-primary font-medium">
                    Placement Pts (P.P.) + Kill Pts (Kills × {scoring.eliminationPoint})
                  </strong>
                </span>
              </div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted tabular">
                {lastUpdatedIso
                  ? `Updated: ${formatIstTimestamp(lastUpdatedIso)}`
                  : "Status: Awaiting Verified Results"}
              </div>
            </div>

            {/* Top 3 Highlight Podium (when verified results exist) */}
            {hasResults && (
              <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                {topThree.map((entry) => {
                  const style = getRankStyle(entry.rank);
                  return (
                    <div
                      key={entry.id}
                      className={`border ${style.border} bg-carbon-900 p-5 cut-tr`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] uppercase ${style.badge}`}
                        >
                          {style.label}
                        </span>
                        <Trophy className={`h-4 w-4 ${style.text}`} strokeWidth={1.75} />
                      </div>
                      <div className="mt-4 font-display text-3xl font-bold uppercase text-ink-primary truncate">
                        {entry.squadName}
                      </div>
                      <div className="mt-3 flex items-baseline justify-between border-t border-white/10 pt-3">
                        <span className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-ink-muted">
                          Total Points
                        </span>
                        <span className={`font-display text-4xl font-bold leading-none tabular ${style.text}`}>
                          {entry.totalPoints}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Official Scoreboard Table */}
            <div className="border border-white/12 bg-carbon-900 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/12 bg-carbon-950">
                      <th className="py-3.5 pl-5 pr-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted w-[80px]">
                        Rank
                      </th>
                      <th className="py-3.5 px-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted">
                        Team Name
                      </th>
                      <th className="py-3.5 px-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted text-center w-[76px]">
                        M
                      </th>
                      <th className="py-3.5 px-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted text-center w-[108px]">
                        Booyah
                      </th>
                      <th className="py-3.5 px-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted text-right w-[92px]">
                        P.P.
                      </th>
                      <th className="py-3.5 px-3 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-ink-muted text-right w-[92px]">
                        K.P.
                      </th>
                      <th className="py-3.5 pl-3 pr-5 font-mono text-[10.5px] font-semibold tracking-[0.16em] uppercase text-arena-orange text-right w-[112px]">
                        Total
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/[0.06]">
                    {hasResults ? (
                      rows.map((row) => {
                        const isTop3 = row.rank <= 3;
                        const rankColor =
                          row.rank === 1
                            ? "text-[#F5B041]"
                            : row.rank === 2
                            ? "text-[#C0C7D1]"
                            : row.rank === 3
                            ? "text-[#CD7F45]"
                            : "text-ink-secondary";

                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors hover:bg-white/[0.03] ${
                              isTop3 ? "bg-white/[0.02]" : ""
                            }`}
                          >
                            <td className="py-4 pl-5 pr-3">
                              <span className={`font-display text-2xl font-bold tabular ${rankColor}`}>
                                {String(row.rank).padStart(2, "0")}
                              </span>
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex items-center gap-2.5">
                                {row.tag && (
                                  <span className="border border-white/15 bg-carbon-950 px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary uppercase">
                                    {row.tag}
                                  </span>
                                )}
                                <span className="font-medium text-ink-primary">
                                  {row.squadName}
                                </span>
                                {row.isTied && (
                                  <span className="font-mono text-[9.5px] uppercase text-arena-orange">
                                    TIE
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-3 text-center font-mono text-sm text-ink-secondary tabular">
                              {row.matchesPlayed}
                            </td>
                            <td className="py-4 px-3 text-center font-mono text-sm tabular">
                              {row.wins > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[#F5B041] font-semibold">
                                  <Trophy className="h-3.5 w-3.5" strokeWidth={2} />
                                  {row.wins}
                                </span>
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </td>
                            <td className="py-4 px-3 text-right font-mono text-sm text-ink-primary tabular">
                              {row.placementPoints}
                            </td>
                            <td className="py-4 px-3 text-right font-mono text-sm text-ink-primary tabular">
                              {row.eliminationPoints}
                            </td>
                            <td className="py-4 pl-3 pr-5 text-right font-display text-2xl font-bold text-arena-orange tabular">
                              {row.totalPoints}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-16 px-6 text-center">
                          <div className="mx-auto flex max-w-xl flex-col items-center">
                            <div className="flex h-12 w-12 items-center justify-center border border-white/15 bg-carbon-950 mb-4">
                              <Trophy className="h-6 w-6 text-arena-orange" strokeWidth={1.5} />
                            </div>
                            <h3 className="font-display text-3xl font-bold uppercase text-ink-primary">
                              No Official {game.shortName} Results Yet
                            </h3>
                            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                              {EVENT_CONFIG.leaderboard.notice}
                            </p>

                            {/* Transparent live scoring preview strip */}
                            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                              {placementScale.slice(0, 6).map(({ rank, points }) => (
                                <span
                                  key={rank}
                                  className="border border-white/10 bg-carbon-950 px-2.5 py-1 font-mono text-[10.5px] text-ink-secondary tabular"
                                >
                                  #{rank}: <span className="text-ink-primary">{points}pt</span>
                                </span>
                              ))}
                              <span className="border border-arena-orange/30 bg-arena-orange/10 px-2.5 py-1 font-mono text-[10.5px] text-arena-orange tabular">
                                Elim: +{scoring.eliminationPoint}pt
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Scoring honesty note */}
            <div className="mt-4 flex items-start gap-2.5 text-xs text-ink-muted">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-arena-orange" strokeWidth={1.75} />
              <span>
                Rankings and totals are calculated automatically from{" "}
                <code className="font-mono text-ink-secondary">
                  src/config/event.ts
                </code>{" "}
                using <code className="font-mono text-ink-secondary">src/lib/scoring.ts</code>{" "}
                once official match data is entered.
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
