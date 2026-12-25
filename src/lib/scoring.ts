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
  entries: LeaderboardEntryInput[] = EVENT_CONFIG.leaderboard.entries[gameId]
): ComputedLeaderboardRow[] {
  const scoring = EVENT_CONFIG.games[gameId].scoring;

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
    };
  });

  computed.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;

    if (gameId === "freefire") {
      // Free Fire tie-breaker order: Booyahs -> Eliminations -> Placement Pts -> Best last match
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.eliminationPoints !== a.eliminationPoints)
        return b.eliminationPoints - a.eliminationPoints;
      if (b.placementPoints !== a.placementPoints)
        return b.placementPoints - a.placementPoints;
      if (a.lastMatchPlacement !== b.lastMatchPlacement)
        return a.lastMatchPlacement - b.lastMatchPlacement;
    } else {
      // BGMI tie-breaker order: Placement Pts -> Wins -> Eliminations -> Best last match
      if (b.placementPoints !== a.placementPoints)
        return b.placementPoints - a.placementPoints;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.eliminationPoints !== a.eliminationPoints)
        return b.eliminationPoints - a.eliminationPoints;
      if (a.lastMatchPlacement !== b.lastMatchPlacement)
        return a.lastMatchPlacement - b.lastMatchPlacement;
    }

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
