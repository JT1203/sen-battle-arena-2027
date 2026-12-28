import {
  EVENT_CONFIG,
  type GameId,
  type LeaderboardEntryInput,
  type ScoringRules,
} from "@/config/event";

export interface ComputedLeaderboardRow {
  id: string;
  rank: number;
  squadName: string;
  tag?: string;
  matchesPlayed: number;
  placementPoints: number;
  eliminations: number;
  eliminationPoints: number;
  penalties: number;
  totalPoints: number;
  wins: number;
  lastMatchPlacement: number;
  lastMatchPoints?: number;
  isTied: boolean;
}

export function getPlacementPoints(
  placements: number[],
  scoring: ScoringRules
): number {
  return placements.reduce((sum, pos) => {
    return sum + (scoring.placementPoints[pos] ?? 0);
  }, 0);
}

export function computeLeaderboard(
  gameId: GameId,
  entries: LeaderboardEntryInput[] = EVENT_CONFIG.leaderboard.entries[gameId],
  scoringOverride?: ScoringRules
): ComputedLeaderboardRow[] {
  const scoring = scoringOverride ?? EVENT_CONFIG.games[gameId].scoring;
  if (!scoring) {
    return [];
  }

  const computed = entries.map((entry) => {
    const placementPoints =
      typeof entry.placementPointsOverride === "number"
        ? entry.placementPointsOverride
        : getPlacementPoints(entry.placements, scoring);
    const eliminationPoints = entry.eliminations * scoring.eliminationPoint;
    const penalties = Math.max(0, entry.penalties);
    const totalPoints = placementPoints + eliminationPoints - penalties;
    const wins = entry.placements.filter((p) => p === 1).length;
    const lastMatchPlacement =
      entry.placements.length > 0
        ? entry.placements[entry.placements.length - 1]
        : 999;

    return {
      id: entry.id,
      rank: 0,
      squadName: entry.squadName,
      tag: entry.tag,
      matchesPlayed: entry.matchesPlayed,
      placementPoints,
      eliminations: entry.eliminations,
      eliminationPoints,
      penalties,
      totalPoints,
      wins,
      lastMatchPlacement,
      isTied: false,
      lastMatchPoints: entry.highestSingleMatchElims ?? 0,
    };
  });

  computed.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;

    // Vinci-Suite / Free Fire tie-breaker order: Booyahs -> Kill Pts -> Placement Pts -> Last Match Points
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.eliminationPoints !== a.eliminationPoints)
      return b.eliminationPoints - a.eliminationPoints;
    if (b.placementPoints !== a.placementPoints)
      return b.placementPoints - a.placementPoints;
    if (b.lastMatchPoints !== a.lastMatchPoints)
      return b.lastMatchPoints - a.lastMatchPoints;
    if (a.lastMatchPlacement !== b.lastMatchPlacement)
      return a.lastMatchPlacement - b.lastMatchPlacement;

    return a.squadName.localeCompare(b.squadName);
  });

  return computed.map((row, index) => {
    const prev = index > 0 ? computed[index - 1] : null;
    const isExactTie =
      prev !== null &&
      prev.totalPoints === row.totalPoints &&
      prev.placementPoints === row.placementPoints &&
      prev.wins === row.wins &&
      prev.eliminationPoints === row.eliminationPoints &&
      prev.lastMatchPlacement === row.lastMatchPlacement;

    return {
      ...row,
      rank: index + 1,
      isTied: isExactTie,
    };
  });
}

export function formatPlacementScale(scoring: ScoringRules): { rank: number; points: number }[] {
  return Object.entries(scoring.placementPoints)
    .map(([rank, points]) => ({ rank: Number(rank), points }))
    .sort((a, b) => a.rank - b.rank);
}

export interface FreeFireMatchResult {
  teamName: string;
  tag?: string;
  place: number;
  kills: number;
}

export interface FreeFireMatchRecord {
  id: string;
  matchNumber: number;
  label?: string;
  createdAt: string;
  results: FreeFireMatchResult[];
}

export function buildEntriesFromMatches(
  matches: FreeFireMatchRecord[],
  scoring: ScoringRules,
  registeredTeams: { squadName: string; tag?: string }[] = []
): LeaderboardEntryInput[] {
  const ordered = [...matches].sort((a, b) => a.matchNumber - b.matchNumber);
  const byTeam = new Map<
    string,
    {
      squadName: string;
      tag?: string;
      placements: number[];
      eliminations: number;
      lastMatchPoints: number;
    }
  >();

  // Seed all registered Free Fire squads first (M = 0, Pts = 0 until they play a match)
  for (const reg of registeredTeams) {
    const name = reg.squadName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!byTeam.has(key)) {
      byTeam.set(key, {
        squadName: name,
        tag: reg.tag,
        placements: [],
        eliminations: 0,
        lastMatchPoints: 0,
      });
    }
  }

  for (const m of ordered) {
    for (const r of m.results) {
      const name = r.teamName.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = byTeam.get(key) ?? {
        squadName: name,
        tag: r.tag,
        placements: [],
        eliminations: 0,
        lastMatchPoints: 0,
      };
      const placePts = scoring.placementPoints[r.place] ?? 0;
      const matchPts = placePts + r.kills * scoring.eliminationPoint;
      existing.placements.push(r.place);
      existing.eliminations += r.kills;
      existing.lastMatchPoints = matchPts;
      if (r.tag && !existing.tag) existing.tag = r.tag;
      byTeam.set(key, existing);
    }
  }

  return Array.from(byTeam.entries()).map(([key, t], idx) => ({
    id: `ff-${idx + 1}-${key.replace(/[^a-z0-9]+/g, "-")}`,
    squadName: t.squadName,
    tag: t.tag,
    matchesPlayed: t.placements.length,
    placements: t.placements,
    eliminations: t.eliminations,
    penalties: 0,
    highestSingleMatchElims: t.lastMatchPoints,
  }));
}
