export interface RegisteredRosterPlayer {
  fullName: string;
  ign: string;
  uid: string;
}

export interface RegisteredTeamRoster {
  ticketId: string;
  squadName: string;
  tag?: string;
  players: RegisteredRosterPlayer[];
}

export interface DetectedPlayerRow {
  rawName: string;
  rawUid?: string;
  place?: number | null;
  kills: number;
  matchedSquadName?: string;
  teamKillsTotal?: number | null;
}

export interface MatchedPlayerDetail {
  rawName: string;
  rawUid: string;
  kills: number;
  place: number | null;
  matchedBy: "uid-exact" | "uid-close" | "ign-exact" | "name-exact" | "fuzzy" | "visual-hint";
  matchedLabel: string;
  confidence: "high" | "medium";
}

export interface MatchedTeamResult {
  ticketId: string;
  squadName: string;
  tag?: string;
  place: number | null;
  kills: number;
  confidence: "high" | "medium";
  matchedPlayers: MatchedPlayerDetail[];
  teamKillsTotal?: number | null;
}

export interface UnmatchedPlayerResult {
  rawName: string;
  rawUid: string;
  kills: number;
  place: number | null;
}

export interface MatchDetectionOutput {
  teams: MatchedTeamResult[];
  unmatchedPlayers: UnmatchedPlayerResult[];
  detectedRowCount: number;
  rosterCount: number;
}

/**
 * Normalizes Free Fire stylized Unicode IGNs for comparison:
 * - NFKC converts full-width/superscript/math symbols to plain ASCII when possible
 * - Strips zero-width & Hangul filler characters (U+3164, commonly used as spaces in FF)
 * - Lowercases and keeps letters/digits only
 */
export function normalizeForMatch(value: string): string {
  if (!value) return "";
  return value
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\u00A0]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function normalizeUid(value: string): string {
  if (!value) return "";
  return value.replace(/\D/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  return 1 - levenshtein(a, b) / maxLen;
}

interface RosterCandidate {
  roster: RegisteredTeamRoster;
  player: RegisteredRosterPlayer;
  normIgn: string;
  normFull: string;
  normUid: string;
}

function buildCandidates(rosters: RegisteredTeamRoster[]): RosterCandidate[] {
  const out: RosterCandidate[] = [];
  for (const roster of rosters) {
    for (const player of roster.players) {
      out.push({
        roster,
        player,
        normIgn: normalizeForMatch(player.ign),
        normFull: normalizeForMatch(player.fullName),
        normUid: normalizeUid(player.uid),
      });
    }
  }
  return out;
}

interface SingleMatch {
  roster: RegisteredTeamRoster;
  matchedBy: MatchedPlayerDetail["matchedBy"];
  matchedLabel: string;
  confidence: "high" | "medium";
  score: number;
  playerKey: string;
}

function matchSinglePlayer(
  row: DetectedPlayerRow,
  candidates: RosterCandidate[],
  rosters: RegisteredTeamRoster[]
): SingleMatch | null {
  const rawUid = normalizeUid(row.rawUid ?? "");
  const rawNorm = normalizeForMatch(row.rawName ?? "");
  const rawTrimmedLower = (row.rawName ?? "").trim().toLowerCase();

  // 1. Exact UID match
  if (rawUid.length >= 5) {
    const exact = candidates.find((c) => c.normUid && c.normUid === rawUid);
    if (exact) {
      return {
        roster: exact.roster,
        matchedBy: "uid-exact",
        matchedLabel: `UID ${exact.normUid}`,
        confidence: "high",
        score: 100,
        playerKey: `${exact.roster.ticketId}::uid:${exact.normUid}`,
      };
    }
  }

  // 2. Near-exact UID match (single OCR digit slip on long UIDs)
  if (rawUid.length >= 7) {
    for (const c of candidates) {
      if (c.normUid.length >= 7 && levenshtein(c.normUid, rawUid) === 1) {
        return {
          roster: c.roster,
          matchedBy: "uid-close",
          matchedLabel: `UID ~${c.normUid}`,
          confidence: "medium",
          score: 90,
          playerKey: `${c.roster.ticketId}::uid:${c.normUid}`,
        };
      }
    }
  }

  // 3. Exact IGN match (either raw lowercase or normalized ASCII)
  if (rawTrimmedLower.length >= 2) {
    const rawExact = candidates.find(
      (c) => c.player.ign.trim().toLowerCase() === rawTrimmedLower
    );
    if (rawExact) {
      return {
        roster: rawExact.roster,
        matchedBy: "ign-exact",
        matchedLabel: rawExact.player.ign || rawExact.player.fullName,
        confidence: "high",
        score: 95,
        playerKey: `${rawExact.roster.ticketId}::p:${rawExact.normUid || rawExact.normIgn || rawExact.normFull}`,
      };
    }
  }

  if (rawNorm.length >= 3) {
    const exactIgn = candidates.find((c) => c.normIgn && c.normIgn === rawNorm);
    if (exactIgn) {
      return {
        roster: exactIgn.roster,
        matchedBy: "ign-exact",
        matchedLabel: exactIgn.player.ign || exactIgn.player.fullName,
        confidence: "high",
        score: 92,
        playerKey: `${exactIgn.roster.ticketId}::p:${exactIgn.normUid || exactIgn.normIgn || exactIgn.normFull}`,
      };
    }

    const exactFull = candidates.find((c) => c.normFull && c.normFull === rawNorm);
    if (exactFull) {
      return {
        roster: exactFull.roster,
        matchedBy: "name-exact",
        matchedLabel: exactFull.player.fullName,
        confidence: "high",
        score: 88,
        playerKey: `${exactFull.roster.ticketId}::p:${exactFull.normUid || exactFull.normIgn || exactFull.normFull}`,
      };
    }
  }

  // 4. Fuzzy IGN / Full Name match
  if (rawNorm.length >= 4) {
    let best: SingleMatch | null = null;
    for (const c of candidates) {
      const targets = [
        { val: c.normIgn, label: c.player.ign || c.player.fullName },
        { val: c.normFull, label: c.player.fullName },
      ].filter((t) => t.val.length >= 4);

      for (const t of targets) {
        let sim = similarity(rawNorm, t.val);
        if (rawNorm.includes(t.val) || t.val.includes(rawNorm)) {
          sim = Math.max(sim, 0.8);
        }
        if (sim >= 0.72) {
          const score = Math.round(sim * 85);
          if (!best || score > best.score) {
            best = {
              roster: c.roster,
              matchedBy: "fuzzy",
              matchedLabel: t.label,
              confidence: "medium",
              score,
              playerKey: `${c.roster.ticketId}::p:${c.normUid || c.normIgn || c.normFull}`,
            };
          }
        }
      }
    }
    if (best) return best;
  }

  // 5. Fallback: verify Gemini's visual hint against registered squad names
  const hint = (row.matchedSquadName ?? "").trim();
  if (hint) {
    const hintNorm = normalizeForMatch(hint);
    const bySquad = rosters.find(
      (r) =>
        r.squadName.trim().toLowerCase() === hint.toLowerCase() ||
        (hintNorm.length >= 3 && normalizeForMatch(r.squadName) === hintNorm)
    );
    if (bySquad) {
      return {
        roster: bySquad,
        matchedBy: "visual-hint",
        matchedLabel: row.rawName.trim() || bySquad.squadName,
        confidence: "medium",
        score: 70,
        playerKey: `${bySquad.ticketId}::raw:${rawNorm || rawTrimmedLower || Math.random().toString(36).slice(2)}`,
      };
    }
  }

  return null;
}

export function matchDetectionsToRosters(
  rows: DetectedPlayerRow[],
  rosters: RegisteredTeamRoster[]
): MatchDetectionOutput {
  const candidates = buildCandidates(rosters);
  const teamMap = new Map<
    string,
    {
      roster: RegisteredTeamRoster;
      place: number | null;
      playersByKey: Map<string, MatchedPlayerDetail>;
      teamKillsTotal: number | null;
      confidence: "high" | "medium";
    }
  >();
  const unmatchedMap = new Map<string, UnmatchedPlayerResult>();

  for (const row of rows) {
    const rawName = String(row.rawName ?? "").trim();
    const rawUid = normalizeUid(String(row.rawUid ?? ""));
    const kills = Math.min(200, Math.max(0, Math.floor(Number(row.kills) || 0)));
    const rawPlace = Number(row.place);
    const place =
      Number.isFinite(rawPlace) && rawPlace >= 1 && rawPlace <= 20
        ? Math.floor(rawPlace)
        : null;
    const rawTeamTotal = Number(row.teamKillsTotal);
    const teamKillsTotal =
      Number.isFinite(rawTeamTotal) && rawTeamTotal >= 0 && rawTeamTotal <= 200
        ? Math.floor(rawTeamTotal)
        : null;

    if (!rawName && !rawUid) continue;

    const match = matchSinglePlayer(row, candidates, rosters);
    if (!match) {
      const uKey = `${rawUid || normalizeForMatch(rawName) || rawName.toLowerCase()}`;
      const existing = unmatchedMap.get(uKey);
      if (!existing || kills > existing.kills || (existing.place === null && place !== null)) {
        unmatchedMap.set(uKey, {
          rawName: rawName || `UID ${rawUid}`,
          rawUid,
          kills: Math.max(kills, existing?.kills ?? 0),
          place: place ?? existing?.place ?? null,
        });
      }
      continue;
    }

    let bucket = teamMap.get(match.roster.ticketId);
    if (!bucket) {
      bucket = {
        roster: match.roster,
        place: null,
        playersByKey: new Map(),
        teamKillsTotal: null,
        confidence: "high",
      };
      teamMap.set(match.roster.ticketId, bucket);
    }

    if (place !== null) {
      bucket.place = bucket.place === null ? place : Math.min(bucket.place, place);
    }
    if (teamKillsTotal !== null) {
      bucket.teamKillsTotal =
        bucket.teamKillsTotal === null
          ? teamKillsTotal
          : Math.max(bucket.teamKillsTotal, teamKillsTotal);
    }

    const prevPlayer = bucket.playersByKey.get(match.playerKey);
    const nextDetail: MatchedPlayerDetail = {
      rawName: rawName || match.matchedLabel,
      rawUid,
      kills: prevPlayer ? Math.max(prevPlayer.kills, kills) : kills,
      place: place ?? prevPlayer?.place ?? null,
      matchedBy: prevPlayer && prevPlayer.confidence === "high" ? prevPlayer.matchedBy : match.matchedBy,
      matchedLabel:
        prevPlayer && prevPlayer.confidence === "high" ? prevPlayer.matchedLabel : match.matchedLabel,
      confidence:
        prevPlayer && prevPlayer.confidence === "high" ? "high" : match.confidence,
    };
    bucket.playersByKey.set(match.playerKey, nextDetail);
    if (match.confidence === "medium" && bucket.confidence === "high") {
      bucket.confidence = "medium";
    }
  }

  const teams: MatchedTeamResult[] = Array.from(teamMap.values()).map((b) => {
    const matchedPlayers = Array.from(b.playersByKey.values());
    const summedKills = matchedPlayers.reduce((sum, p) => sum + p.kills, 0);
    return {
      ticketId: b.roster.ticketId,
      squadName: b.roster.squadName,
      tag: b.roster.tag,
      place: b.place,
      kills: b.teamKillsTotal !== null && b.teamKillsTotal > summedKills ? b.teamKillsTotal : summedKills,
      confidence: b.confidence,
      matchedPlayers,
      teamKillsTotal: b.teamKillsTotal,
    };
  });

  teams.sort((a, b) => {
    const pa = a.place ?? 999;
    const pb = b.place ?? 999;
    if (pa !== pb) return pa - pb;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return a.squadName.localeCompare(b.squadName);
  });

  return {
    teams,
    unmatchedPlayers: Array.from(unmatchedMap.values()),
    detectedRowCount: rows.length,
    rosterCount: rosters.length,
  };
}
