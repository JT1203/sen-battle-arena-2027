"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Save,
  Plus,
  Trash2,
  Megaphone,
  KeyRound,
  Trophy,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  History,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import {
  EVENT_CONFIG,
  type GameId,
  type LeaderboardEntryInput,
  type ScoringRules,
} from "@/config/event";
import {
  buildEntriesFromMatches,
  computeLeaderboard,
  type FreeFireMatchRecord,
} from "@/lib/scoring";
import {
  type TournamentState,
  type AnnouncementLevel,
} from "@/lib/tournament-state";
import { refreshTournamentState } from "@/lib/useTournamentState";
import { NumericInput } from "@/components/NumericInput";
import {
  MatchScreenshotImporter,
  type DetectedTeamApply,
} from "@/components/MatchScreenshotImporter";
import { type RegisteredTeamRoster } from "@/lib/roster-match";

interface AdminTournamentControlsProps {
  mode: "leaderboard" | "controls";
  pin: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

interface MatchSlotDraft {
  teamName: string;
  place: number;
  kills: number;
}

type PointsSubTab = "standings" | "add-match" | "history" | "scoring";

function makeEmptySlots(count = 12, prefillNames: string[] = []): MatchSlotDraft[] {
  return Array.from({ length: count }, (_, i) => ({
    teamName: prefillNames[i] ?? "",
    place: i + 1,
    kills: 0,
  }));
}

export function AdminTournamentControls({
  mode,
  pin,
  onNotice,
  onError,
}: AdminTournamentControlsProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Controls state
  const [annEnabled, setAnnEnabled] = useState(false);
  const [annMessage, setAnnMessage] = useState("");
  const [annLevel, setAnnLevel] = useState<AnnouncementLevel>("info");

  const [bgmiRoom, setBgmiRoom] = useState({
    matchLabel: "BGMI TDM Match Lobby",
    map: "Warehouse",
    roomId: "",
    password: "",
    note: "Strictly M416 only · No Level 3 helmet/vest · No house guns.",
    published: false,
  });
  const [ffRoom, setFfRoom] = useState({
    matchLabel: "Free Fire Match Lobby",
    map: "Bermuda",
    roomId: "",
    password: "",
    note: "Character skills ON · Gun attributes OFF.",
    published: false,
  });

  // Vinci-Suite style Match Manager state
  const defaultFfScoring = EVENT_CONFIG.games.freefire.scoring!;
  const [ffElimPt, setFfElimPt] = useState<number>(defaultFfScoring.eliminationPoint);
  const [ffPlacements, setFfPlacements] = useState<Record<number, number>>({
    ...defaultFfScoring.placementPoints,
  });
  const [matches, setMatches] = useState<FreeFireMatchRecord[]>([]);
  const [savedLeaderboardEntries, setSavedLeaderboardEntries] = useState<LeaderboardEntryInput[]>([]);
  const [registeredTeams, setRegisteredTeams] = useState<{ squadName: string; tag?: string }[]>([]);
  const [registeredRosters, setRegisteredRosters] = useState<RegisteredTeamRoster[]>([]);
  const [highlightedSlotIdx, setHighlightedSlotIdx] = useState<number | null>(null);
  const [subTab, setSubTab] = useState<PointsSubTab>("standings");
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [inlineFeedback, setInlineFeedback] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Add / Edit Match editor state
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [matchNumber, setMatchNumber] = useState<number>(1);
  const [matchSlots, setMatchSlots] = useState<MatchSlotDraft[]>(makeEmptySlots(12));

  const fetchLiveState = async (showLoader = false): Promise<{
    loadedMatches: FreeFireMatchRecord[];
    loadedTeams: { squadName: string; tag?: string }[];
  } | null> => {
    if (showLoader) setLoading(true);
    try {
      const res = await fetch("/api/tournament-state", {
        headers: { "x-admin-pin": pin },
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        onError(json?.error || "Could not load tournament controls.");
        return null;
      }
      const s = json.state as TournamentState;
      const fromApi = Array.isArray(json.registeredFreeFireTeams)
        ? (json.registeredFreeFireTeams as { squadName: string; tag?: string }[])
        : [];
      const rostersFromApi = Array.isArray(json.registeredFreeFireRosters)
        ? (json.registeredFreeFireRosters as RegisteredTeamRoster[])
        : [];
      const fallbackTeams = (s?.leaderboard?.entries?.freefire ?? []).map((e) => ({
        squadName: e.squadName,
        tag: e.tag,
      }));
      const seenTeamKeys = new Set<string>();
      const loadedTeams: { squadName: string; tag?: string }[] = [];
      for (const t of [...fromApi, ...fallbackTeams]) {
        const key = t.squadName.trim().toLowerCase();
        if (!key || seenTeamKeys.has(key)) continue;
        seenTeamKeys.add(key);
        loadedTeams.push(t);
      }
      const loadedMatches = Array.isArray(s?.freefireMatches) ? s.freefireMatches : [];

      if (s) {
        setAnnEnabled(s.announcement.enabled);
        setAnnMessage(s.announcement.message);
        setAnnLevel(s.announcement.level);
        setBgmiRoom({
          matchLabel: s.rooms.bgmi.matchLabel,
          map: s.rooms.bgmi.map,
          roomId: s.rooms.bgmi.roomId,
          password: s.rooms.bgmi.password,
          note: s.rooms.bgmi.note,
          published: s.rooms.bgmi.published,
        });
        setFfRoom({
          matchLabel: s.rooms.freefire.matchLabel,
          map: s.rooms.freefire.map,
          roomId: s.rooms.freefire.roomId,
          password: s.rooms.freefire.password,
          note: s.rooms.freefire.note,
          published: s.rooms.freefire.published,
        });
        if (s.freefireScoring) {
          setFfElimPt(s.freefireScoring.eliminationPoint);
          setFfPlacements({ ...s.freefireScoring.placementPoints });
        }
        setMatches(loadedMatches);
        setSavedLeaderboardEntries(
          Array.isArray(s?.leaderboard?.entries?.freefire)
            ? s.leaderboard.entries.freefire
            : []
        );
        setRegisteredTeams(loadedTeams);
        setRegisteredRosters(rostersFromApi);
        const nextNum =
          loadedMatches.length > 0
            ? Math.max(...loadedMatches.map((m) => m.matchNumber)) + 1
            : 1;
        setMatchNumber(nextNum);
      }
      return { loadedMatches, loadedTeams };
    } catch {
      onError("Network error while loading tournament state.");
      return null;
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLiveState(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  const activeScoring: ScoringRules = useMemo(() => {
    const cleaned: Record<number, number> = {};
    Object.entries(ffPlacements).forEach(([k, v]) => {
      const pts = Math.max(0, Number(v) || 0);
      if (pts > 0 || Number(k) <= 10) cleaned[Number(k)] = pts;
    });
    return {
      eliminationPoint: ffElimPt,
      placementPoints: cleaned,
      tieBreakers: defaultFfScoring.tieBreakers,
      note: "Official tournament point structure configured by organisers.",
    };
  }, [ffElimPt, ffPlacements, defaultFfScoring.tieBreakers]);

  const hasManualStudioEntries = useMemo(
    () =>
      matches.length === 0 &&
      savedLeaderboardEntries.some(
        (e) => typeof e.placementPointsOverride === "number" || e.matchesPlayed > 0
      ),
    [matches.length, savedLeaderboardEntries]
  );

  const computedStandings = useMemo(() => {
    const entries = hasManualStudioEntries
      ? savedLeaderboardEntries
      : buildEntriesFromMatches(matches, activeScoring, registeredTeams);
    return computeLeaderboard("freefire", entries, activeScoring);
  }, [hasManualStudioEntries, savedLeaderboardEntries, matches, activeScoring, registeredTeams]);

  const knownTeamsCount = useMemo(() => {
    const seen = new Set<string>();
    for (const r of registeredTeams) {
      const key = r.squadName.trim().toLowerCase();
      if (key) seen.add(key);
    }
    for (const m of matches) {
      for (const r of m.results) {
        const key = r.teamName.trim().toLowerCase();
        if (key) seen.add(key);
      }
    }
    return seen.size;
  }, [matches, registeredTeams]);
  void knownTeamsCount;

  const savePayload = async (
    payload: Record<string, unknown>,
    successMsg: string
  ): Promise<TournamentState | null> => {
    setSaving(true);
    setInlineFeedback(null);
    onError("");
    onNotice("");
    try {
      const res = await fetch("/api/tournament-state", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": pin,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Failed to save changes.";
        setInlineFeedback({ kind: "err", msg });
        onError(msg);
        return null;
      }
      setInlineFeedback({ kind: "ok", msg: successMsg });
      onNotice(successMsg);
      void refreshTournamentState();
      return (json.state ?? null) as TournamentState | null;
    } catch {
      const msg = "Network error while saving.";
      setInlineFeedback({ kind: "err", msg });
      onError(msg);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const openNewMatchEditor = async () => {
    setEditingMatchId(null);
    const fresh = await fetchLiveState(false);
    const sourceMatches = fresh?.loadedMatches ?? matches;
    const sourceTeams = fresh?.loadedTeams ?? registeredTeams;
    const seen = new Set<string>();
    const teamNames: string[] = [];
    for (const r of sourceTeams) {
      const key = r.squadName.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        teamNames.push(r.squadName.trim());
      }
    }
    for (const m of sourceMatches) {
      for (const r of m.results) {
        const key = r.teamName.trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          teamNames.push(r.teamName.trim());
        }
      }
    }
    const nextNum =
      sourceMatches.length > 0
        ? Math.max(...sourceMatches.map((m) => m.matchNumber)) + 1
        : 1;
    setMatchNumber(nextNum);
    setMatchSlots(makeEmptySlots(Math.max(12, teamNames.length), teamNames));
    setSubTab("add-match");
  };

  const openEditMatch = (m: FreeFireMatchRecord) => {
    setEditingMatchId(m.id);
    setMatchNumber(m.matchNumber);
    const slots = m.results.map((r) => ({
      teamName: r.teamName,
      place: r.place,
      kills: r.kills,
    }));
    while (slots.length < 12) {
      slots.push({ teamName: "", place: slots.length + 1, kills: 0 });
    }
    setMatchSlots(slots);
    setSubTab("add-match");
  };

  const handleApplyDetectedTeams = (detected: DetectedTeamApply[]) => {
    setMatchSlots((prev) => {
      const next = [...prev];
      for (const d of detected) {
        const key = d.squadName.trim().toLowerCase();
        const existingIdx = next.findIndex(
          (s) => s.teamName.trim().toLowerCase() === key
        );
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            teamName: d.squadName,
            place: d.place !== null ? d.place : next[existingIdx].place,
            kills: d.kills,
          };
        } else {
          const emptyIdx = next.findIndex((s) => s.teamName.trim().length === 0);
          if (emptyIdx >= 0) {
            next[emptyIdx] = {
              teamName: d.squadName,
              place: d.place !== null ? d.place : emptyIdx + 1,
              kills: d.kills,
            };
          } else {
            next.push({
              teamName: d.squadName,
              place: d.place !== null ? d.place : next.length + 1,
              kills: d.kills,
            });
          }
        }
      }
      return next;
    });
  };

  const handleFocusTeamSlot = (squadName: string) => {
    const key = squadName.trim().toLowerCase();
    let targetIdx = matchSlots.findIndex(
      (s) => s.teamName.trim().toLowerCase() === key
    );
    if (targetIdx < 0) {
      const emptyIdx = matchSlots.findIndex((s) => s.teamName.trim().length === 0);
      if (emptyIdx >= 0) {
        targetIdx = emptyIdx;
        setMatchSlots((prev) =>
          prev.map((s, i) => (i === emptyIdx ? { ...s, teamName: squadName } : s))
        );
      } else {
        targetIdx = matchSlots.length;
        setMatchSlots((prev) => [
          ...prev,
          { teamName: squadName, place: prev.length + 1, kills: 0 },
        ]);
      }
    }
    setHighlightedSlotIdx(targetIdx);
    window.setTimeout(() => setHighlightedSlotIdx(null), 2200);
  };

  const handleSaveMatch = async () => {
    const filled = matchSlots
      .filter((s) => s.teamName.trim().length > 0)
      .map((s) => ({
        teamName: s.teamName.trim(),
        place: Math.min(20, Math.max(1, Math.floor(Number(s.place) || 12))),
        kills: Math.min(200, Math.max(0, Math.floor(Number(s.kills) || 0))),
      }));

    if (filled.length === 0) {
      const msg = "Enter at least one team result before saving the match.";
      setInlineFeedback({ kind: "err", msg });
      onError(msg);
      return;
    }

    const record: FreeFireMatchRecord = {
      id: editingMatchId ?? `match-${matchNumber}-${Date.now()}`,
      matchNumber: Math.max(1, Math.floor(Number(matchNumber) || 1)),
      createdAt: new Date().toISOString(),
      results: filled,
    };

    const nextMatches = editingMatchId
      ? matches.map((m) => (m.id === editingMatchId ? record : m))
      : [...matches, record];
    nextMatches.sort((a, b) => a.matchNumber - b.matchNumber);

    const saved = await savePayload(
      { freefireMatches: nextMatches, freefireScoring: activeScoring },
      `Match #${record.matchNumber} saved! Overall standings (${nextMatches.length} matches) updated live on the main website.`
    );
    if (saved) {
      setMatches(saved.freefireMatches ?? nextMatches);
      setSavedLeaderboardEntries(saved.leaderboard?.entries?.freefire ?? []);
      setEditingMatchId(null);
      setSubTab("standings");
    }
  };

  const handleDeleteMatch = async (matchId: string, num: number) => {
    const nextMatches = matches.filter((m) => m.id !== matchId);
    const saved = await savePayload(
      { freefireMatches: nextMatches },
      `Match #${num} deleted. Overall standings recalculated live.`
    );
    if (saved) {
      setMatches(saved.freefireMatches ?? nextMatches);
    }
  };

  const inputCls =
    "w-full border border-white/15 bg-carbon-950 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none";

  if (loading) {
    return (
      <div className="border border-white/12 bg-carbon-900 p-10 text-center font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
        Loading live tournament controls...
      </div>
    );
  }

  if (mode === "leaderboard") {
    const filledCount = matchSlots.filter((s) => s.teamName.trim().length > 0).length;

    return (
      <div className="space-y-5">
        {/* Vinci-Suite style header bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border border-white/12 bg-carbon-900 p-5 cut-tr">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
              <Flame className="h-4 w-4" />
              Free Fire Match &amp; Points Manager
            </div>
            <p className="mt-1 text-xs text-ink-secondary">
              Add match results slot-by-slot. Matches played (<strong className="text-ink-primary">M</strong>), Booyahs, P.P., K.P., and Totals auto-sync to the public leaderboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-arena-orange/40 bg-arena-orange/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-arena-orange tabular">
              {matches.length} {matches.length === 1 ? "Match" : "Matches"}
            </span>
            <span className="border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-emerald-300 tabular">
              {computedStandings.length} {computedStandings.length === 1 ? "Team" : "Teams"}
            </span>
            <button
              type="button"
              onClick={openNewMatchEditor}
              className="inline-flex items-center gap-1.5 bg-arena-orange px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-carbon-950 hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Match
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-white/12 bg-carbon-950">
          {[
            { id: "standings" as const, label: "Overall Standings", icon: Trophy },
            {
              id: "add-match" as const,
              label: editingMatchId ? `Edit Match #${matchNumber}` : "+ Add Match",
              icon: Plus,
            },
            {
              id: "history" as const,
              label: `Match History (${matches.length})`,
              icon: History,
            },
            { id: "scoring" as const, label: "Scoring Rules", icon: SlidersHorizontal },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === "add-match" && !editingMatchId && subTab !== "add-match") {
                    openNewMatchEditor();
                    return;
                  }
                  setSubTab(t.id);
                }}
                className={`flex items-center justify-center gap-2 py-3 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-arena-orange bg-carbon-900 text-ink-primary"
                    : "border-transparent text-ink-muted hover:text-ink-primary"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-arena-orange" : ""}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. Overall Standings */}
        {subTab === "standings" && (
          <div className="border border-white/12 bg-carbon-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3 bg-carbon-950">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-secondary">
                Tie-Breaker: 1) Booyahs → 2) Kill Pts → 3) Place Pts → 4) Last Match Pts
              </span>
              <span className="font-mono text-[10.5px] uppercase text-arena-orange">
                Per Kill: +{ffElimPt} PT
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/12 bg-carbon-950/70">
                    <th className="py-3 pl-5 pr-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted w-[76px]">Rank</th>
                    <th className="py-3 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">Team Name</th>
                    <th className="py-3 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted text-center w-[70px]">M</th>
                    <th className="py-3 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted text-center w-[104px]">Booyah</th>
                    <th className="py-3 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted text-right w-[86px]">P.P.</th>
                    <th className="py-3 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-muted text-right w-[86px]">K.P.</th>
                    <th className="py-3 pl-3 pr-5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-arena-orange text-right w-[104px]">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {computedStandings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-14 px-6 text-center">
                        <p className="font-display text-2xl uppercase text-ink-primary">
                          No Matches Recorded Yet
                        </p>
                        <p className="mt-1.5 text-xs text-ink-secondary">
                          Click &ldquo;+ Add Match&rdquo; to enter Match #1 team placements and kills. Overall standings will calculate and publish automatically.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    computedStandings.map((row) => (
                      <tr key={row.id} className="hover:bg-white/[0.025]">
                        <td className="py-3.5 pl-5 pr-3 font-display text-2xl font-bold tabular text-ink-primary">
                          {String(row.rank).padStart(2, "0")}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-ink-primary">
                          {row.squadName}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-sm text-ink-secondary tabular">
                          {row.matchesPlayed}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-sm tabular">
                          {row.wins > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[#F5B041] font-semibold">
                              <Trophy className="h-3.5 w-3.5" />
                              {row.wins}
                            </span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-sm text-ink-primary tabular">
                          {row.placementPoints}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-sm text-ink-primary tabular">
                          {row.eliminationPoints}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right font-display text-2xl font-bold text-arena-orange tabular">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. Add / Edit Match Slot Entry (Vinci-Suite style) */}
        {subTab === "add-match" && (
          <div className="border border-white/12 bg-carbon-900 p-5 sm:p-6 space-y-5 cut-tr">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Match Number
                  </label>
                  <NumericInput
                    min={1}
                    max={99}
                    integer
                    value={matchNumber}
                    onValueChange={setMatchNumber}
                    className={`${inputCls} w-28 font-mono tabular text-center`}
                  />
                </div>
                <div className="pt-4 font-mono text-[11px] uppercase text-ink-secondary tabular">
                  Teams Filled: <strong className="text-emerald-400">{filledCount}</strong> / {matchSlots.length}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMatchSlots((prev) => [
                      ...prev,
                      { teamName: "", place: prev.length + 1, kills: 0 },
                    ])
                  }
                  className="inline-flex items-center gap-1 border border-white/20 bg-carbon-950 px-3 py-2 font-mono text-[10.5px] uppercase hover:border-arena-orange cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-arena-orange" />
                  1 Team
                </button>
                <button
                  type="button"
                  onClick={() => setMatchSlots(makeEmptySlots(12))}
                  className="inline-flex items-center gap-1 border border-white/15 bg-carbon-950 px-3 py-2 font-mono text-[10.5px] uppercase text-ink-muted hover:text-ink-primary cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            <MatchScreenshotImporter
              pin={pin}
              rosters={registeredRosters}
              onApplyDetected={handleApplyDetectedTeams}
              onFocusTeam={handleFocusTeamSlot}
            />

            <div className="space-y-2">
              <div className="hidden sm:grid grid-cols-12 gap-2 px-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-muted">
                <div className="col-span-1 text-center">#</div>
                <div className="col-span-5">Team Name</div>
                <div className="col-span-2 text-center">Place</div>
                <div className="col-span-2 text-center">Kills</div>
                <div className="col-span-2 text-right pr-2">Match Pts</div>
              </div>

              {matchSlots.map((slot, idx) => {
                const placePts = activeScoring.placementPoints[slot.place] ?? 0;
                const matchPts = placePts + slot.kills * activeScoring.eliminationPoint;
                return (
                  <div
                    key={idx}
                    className={`grid grid-cols-12 gap-2 items-center border p-2 transition-colors ${
                      highlightedSlotIdx === idx
                        ? "border-arena-orange bg-arena-orange/15"
                        : "border-white/10 bg-carbon-950"
                    }`}
                  >
                    <div className="col-span-1 text-center font-mono text-xs text-ink-muted tabular">
                      {idx + 1}
                    </div>
                    <div className="col-span-5">
                      <input
                        type="text"
                        placeholder={`Team ${idx + 1}`}
                        value={slot.teamName}
                        onChange={(e) =>
                          setMatchSlots((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, teamName: e.target.value } : s
                            )
                          )
                        }
                        className="w-full border border-white/10 bg-carbon-900 px-2.5 py-1.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <NumericInput
                        min={1}
                        max={20}
                        integer
                        ariaLabel={`Place for slot ${idx + 1}`}
                        value={slot.place}
                        onValueChange={(val) =>
                          setMatchSlots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, place: val } : s))
                          )
                        }
                        className="w-full border border-white/10 bg-carbon-900 px-2 py-1.5 text-sm font-mono text-ink-primary text-center tabular focus:border-arena-orange focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <NumericInput
                        min={0}
                        max={200}
                        integer
                        ariaLabel={`Kills for slot ${idx + 1}`}
                        value={slot.kills}
                        onValueChange={(val) =>
                          setMatchSlots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, kills: val } : s))
                          )
                        }
                        className="w-full border border-white/10 bg-carbon-900 px-2 py-1.5 text-sm font-mono text-ink-primary text-center tabular focus:border-arena-orange focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 text-right pr-2 font-mono text-sm font-semibold text-arena-orange tabular">
                      {slot.teamName.trim() ? matchPts : "—"}
                    </div>
                  </div>
                );
              })}
            </div>

            {inlineFeedback && (
              <div
                className={`border px-4 py-2.5 text-xs ${
                  inlineFeedback.kind === "ok"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                }`}
              >
                {inlineFeedback.msg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              {editingMatchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMatchId(null);
                    setSubTab("history");
                  }}
                  className="border border-white/20 px-4 py-2 font-mono text-xs uppercase text-ink-secondary hover:text-ink-primary cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveMatch}
                className="ml-auto inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {saving
                  ? "Saving Match..."
                  : editingMatchId
                  ? `Update Match #${matchNumber}`
                  : `Save Match #${matchNumber} & Update Live Standings`}
              </button>
            </div>
          </div>
        )}

        {/* 3. Match History */}
        {subTab === "history" && (
          <div className="space-y-3">
            {matches.length === 0 ? (
              <div className="border border-dashed border-white/15 bg-carbon-900 p-10 text-center text-sm text-ink-muted">
                No matches added yet. Add Match #1 to start building match history.
              </div>
            ) : (
              [...matches]
                .sort((a, b) => b.matchNumber - a.matchNumber)
                .map((m) => {
                  const isOpen = expandedMatchId === m.id;
                  const winner = m.results.find((r) => r.place === 1);
                  return (
                    <div key={m.id} className="border border-white/12 bg-carbon-900">
                      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="bg-arena-orange/15 border border-arena-orange/40 px-2.5 py-1 font-mono text-xs font-bold text-arena-orange uppercase">
                            Match #{m.matchNumber}
                          </span>
                          <span className="font-mono text-xs text-ink-secondary tabular">
                            {m.results.length} Teams
                          </span>
                          {winner && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#F5B041]">
                              <Trophy className="h-3.5 w-3.5" />
                              Booyah: <strong>{winner.teamName}</strong>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedMatchId(isOpen ? null : m.id)}
                            className="inline-flex items-center gap-1 border border-white/15 bg-carbon-950 px-3 py-1.5 font-mono text-[10.5px] uppercase text-ink-secondary hover:text-ink-primary cursor-pointer"
                          >
                            {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            {isOpen ? "Hide" : "Show"} Teams
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditMatch(m)}
                            className="inline-flex items-center gap-1 border border-white/15 bg-carbon-950 px-3 py-1.5 font-mono text-[10.5px] uppercase text-ink-secondary hover:border-arena-orange hover:text-ink-primary cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteMatch(m.id, m.matchNumber)}
                            aria-label={`Delete Match ${m.matchNumber}`}
                            className="border border-white/15 bg-carbon-950 p-1.5 text-ink-muted hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-white/10 bg-carbon-950 px-5 py-3 overflow-x-auto">
                          <table className="w-full text-xs font-mono">
                            <thead>
                              <tr className="text-ink-muted uppercase border-b border-white/10">
                                <th className="py-2 text-left">Place</th>
                                <th className="py-2 text-left">Team</th>
                                <th className="py-2 text-right">P.P.</th>
                                <th className="py-2 text-right">Kills</th>
                                <th className="py-2 text-right text-arena-orange">Pts</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.05]">
                              {[...m.results]
                                .sort((a, b) => a.place - b.place)
                                .map((r, i) => {
                                  const pp = activeScoring.placementPoints[r.place] ?? 0;
                                  const kp = r.kills * activeScoring.eliminationPoint;
                                  return (
                                    <tr key={i}>
                                      <td className="py-2 text-ink-secondary">#{r.place}</td>
                                      <td className="py-2 font-sans text-ink-primary">{r.teamName}</td>
                                      <td className="py-2 text-right text-ink-secondary">{pp}</td>
                                      <td className="py-2 text-right text-ink-secondary">{r.kills}</td>
                                      <td className="py-2 text-right text-arena-orange font-bold">{pp + kp}</td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        )}

        {/* 4. Customizable Free Fire Scoring Rules */}
        {subTab === "scoring" && (
          <div className="border border-white/12 bg-carbon-900 p-6 space-y-4 cut-tr">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
                  <SlidersHorizontal className="h-4 w-4" />
                  Customize Free Fire Scoring Values
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  Saving automatically recalculates every match in Match History, the live public leaderboard, rulebook matrix, and Studio sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFfElimPt(defaultFfScoring.eliminationPoint);
                  setFfPlacements({ ...defaultFfScoring.placementPoints });
                }}
                className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-950 px-3 py-1.5 font-mono text-[10.5px] uppercase text-ink-secondary hover:border-arena-orange hover:text-ink-primary cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              <div className="border border-arena-orange/40 bg-arena-orange/10 p-2.5">
                <label className="block font-mono text-[9.5px] uppercase text-arena-orange mb-1">
                  Per Kill
                </label>
                <NumericInput
                  min={0}
                  max={20}
                  step={0.5}
                  integer={false}
                  ariaLabel="Points per kill"
                  value={ffElimPt}
                  onValueChange={setFfElimPt}
                  className={`${inputCls} font-mono tabular text-center`}
                />
              </div>

              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((rank) => (
                <div key={rank} className="border border-white/10 bg-carbon-950/60 p-2.5">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Rank #{rank}
                  </label>
                  <NumericInput
                    min={0}
                    max={100}
                    integer
                    ariaLabel={`Placement points for rank ${rank}`}
                    value={ffPlacements[rank] ?? 0}
                    onValueChange={(val) =>
                      setFfPlacements((prev) => ({ ...prev, [rank]: val }))
                    }
                    className={`${inputCls} font-mono tabular text-center`}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end border-t border-white/10 pt-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  void savePayload(
                    { freefireScoring: activeScoring },
                    "Free Fire scoring values saved! All matches and live standings recalculated."
                  );
                }}
                className="inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Scoring Values"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live Announcement Banner Control */}
      <div className="border border-white/12 bg-carbon-900 p-6 space-y-4 cut-tr">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange">
            <Megaphone className="h-4 w-4" />
            Live Announcement Banner
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-mono uppercase cursor-pointer">
            <input
              type="checkbox"
              checked={annEnabled}
              onChange={(e) => setAnnEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#FF5A1F]"
            />
            Show on public website
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-3">
            <input
              type="text"
              placeholder="e.g. Check-in Gate 2 is now open · BGMI Lobby 1 starts at 09:30 AM IST"
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              className={inputCls}
            />
          </div>
          <select
            aria-label="Announcement level"
            value={annLevel}
            onChange={(e) => setAnnLevel(e.target.value as AnnouncementLevel)}
            className={`${inputCls} font-mono uppercase`}
          >
            <option value="info">Info Notice</option>
            <option value="live">Live Alert</option>
            <option value="urgent">Urgent Alert</option>
          </select>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            savePayload(
              {
                announcement: {
                  enabled: annEnabled,
                  message: annMessage,
                  level: annLevel,
                },
              },
              annEnabled ? "Live announcement banner published." : "Announcement banner hidden."
            )
          }
          className="inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Save Announcement
        </button>
      </div>

      {/* Room ID & Password Broadcast Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {(
          [
            { key: "bgmi" as GameId, title: "BGMI Room Credentials", state: bgmiRoom, setter: setBgmiRoom },
            { key: "freefire" as GameId, title: "Free Fire Room Credentials", state: ffRoom, setter: setFfRoom },
          ] as const
        ).map(({ key, title, state, setter }) => (
          <div
            key={key}
            className="border border-white/12 bg-carbon-900 p-6 space-y-4 cut-tr"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange">
                <KeyRound className="h-4 w-4" />
                {title}
              </div>
              <label className="inline-flex items-center gap-2 text-[11px] font-mono uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.published}
                  onChange={(e) => setter({ ...state, published: e.target.checked })}
                  className="h-4 w-4 accent-[#FF5A1F]"
                />
                Visible to Checked-In
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Match Label"
                value={state.matchLabel}
                onChange={(e) => setter({ ...state, matchLabel: e.target.value })}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Map (e.g. Warehouse / Bermuda)"
                value={state.map}
                onChange={(e) => setter({ ...state, map: e.target.value })}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Custom Room ID"
                value={state.roomId}
                onChange={(e) => setter({ ...state, roomId: e.target.value })}
                className={`${inputCls} font-mono`}
              />
              <input
                type="text"
                placeholder="Room Password"
                value={state.password}
                onChange={(e) => setter({ ...state, password: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>

            <input
              type="text"
              placeholder="Optional briefing note (e.g. Join 10 mins before lock)"
              value={state.note}
              onChange={(e) => setter({ ...state, note: e.target.value })}
              className={inputCls}
            />

            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePayload(
                  { rooms: { [key]: state } },
                  `${key === "bgmi" ? "BGMI" : "Free Fire"} room credentials saved${state.published ? " and published to checked-in players" : " (hidden)"}.`
                )
              }
              className="inline-flex items-center gap-2 bg-arena-orange px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save {key === "bgmi" ? "BGMI" : "Free Fire"} Room
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
