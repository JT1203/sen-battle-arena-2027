import fs from "node:fs";
import path from "node:path";
import { EVENT_CONFIG, type GameId, type LeaderboardEntryInput, type ScoringRules } from "@/config/event";
import { readRegistrations } from "@/lib/store";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  buildEntriesFromMatches,
  type FreeFireMatchRecord,
  type FreeFireMatchResult,
} from "@/lib/scoring";
import {
  type RegisteredRosterPlayer,
  type RegisteredTeamRoster,
} from "@/lib/roster-match";

export {
  buildEntriesFromMatches,
  type FreeFireMatchRecord,
  type FreeFireMatchResult,
  type RegisteredRosterPlayer,
  type RegisteredTeamRoster,
};

export type AnnouncementLevel = "info" | "live" | "urgent";

export interface AnnouncementState {
  enabled: boolean;
  message: string;
  level: AnnouncementLevel;
  updatedAt: string | null;
}

export interface RoomCredentialState {
  matchLabel: string;
  map: string;
  roomId: string;
  password: string;
  note: string;
  published: boolean;
  updatedAt: string | null;
}

export interface TournamentState {
  announcement: AnnouncementState;
  bgmiEntryMode: "individual" | "squad";
  rooms: Record<GameId, RoomCredentialState>;
  freefireScoring?: ScoringRules;
  freefireMatches?: FreeFireMatchRecord[];
  leaderboard: {
    lastUpdatedIso: string | null;
    entries: Record<GameId, LeaderboardEntryInput[]>;
  };
  freefireLeaderboardMode?: "matches" | "studio";
  freefirePublishedMatchCount?: number | null;
}

const DATA_DIR = path.join(process.cwd(), "data");
const STATE_PATH = path.join(DATA_DIR, "tournament-state.json");

export function getDefaultTournamentState(): TournamentState {
  return {
    announcement: {
      enabled: false,
      message: "",
      level: "info",
      updatedAt: null,
    },
    bgmiEntryMode: "squad",
    rooms: {
      bgmi: {
        matchLabel: "BGMI Match Lobby",
        map: "TBA",
        roomId: "",
        password: "",
        note: "Room ID and password will appear here when published by organisers for checked-in players.",
        published: false,
        updatedAt: null,
      },
      freefire: {
        matchLabel: "Free Fire Match Lobby",
        map: "TBA",
        roomId: "",
        password: "",
        note: "Room ID and password will appear here when published by organisers for checked-in squads.",
        published: false,
        updatedAt: null,
      },
    },
    freefireScoring: EVENT_CONFIG.games.freefire.scoring
      ? {
          eliminationPoint: EVENT_CONFIG.games.freefire.scoring.eliminationPoint,
          placementPoints: { ...EVENT_CONFIG.games.freefire.scoring.placementPoints },
          tieBreakers: [...EVENT_CONFIG.games.freefire.scoring.tieBreakers],
          note: EVENT_CONFIG.games.freefire.scoring.note,
        }
      : undefined,
    freefireMatches: [],
    leaderboard: {
      lastUpdatedIso: EVENT_CONFIG.leaderboard.lastUpdatedIso,
      entries: {
        bgmi: EVENT_CONFIG.leaderboard.entries.bgmi,
        freefire: EVENT_CONFIG.leaderboard.entries.freefire,
      },
    },
  };
}

function normalizeState(raw: Partial<TournamentState> | null): TournamentState {
  const defaults = getDefaultTournamentState();
  if (!raw) return defaults;
  return {
    announcement: { ...defaults.announcement, ...(raw.announcement || {}) },
    bgmiEntryMode: "squad",
    rooms: {
      bgmi: { ...defaults.rooms.bgmi, ...(raw.rooms?.bgmi || {}) },
      freefire: { ...defaults.rooms.freefire, ...(raw.rooms?.freefire || {}) },
    },
    freefireScoring: raw.freefireScoring?.placementPoints
      ? {
          eliminationPoint: Number(raw.freefireScoring.eliminationPoint) || 0,
          placementPoints: raw.freefireScoring.placementPoints,
          tieBreakers: Array.isArray(raw.freefireScoring.tieBreakers)
            ? raw.freefireScoring.tieBreakers
            : defaults.freefireScoring?.tieBreakers ?? [],
          note:
            typeof raw.freefireScoring.note === "string"
              ? raw.freefireScoring.note
              : defaults.freefireScoring?.note ?? "",
        }
      : defaults.freefireScoring,
    freefireMatches: Array.isArray(raw.freefireMatches) ? raw.freefireMatches : [],
    leaderboard: {
      lastUpdatedIso: raw.leaderboard?.lastUpdatedIso ?? defaults.leaderboard.lastUpdatedIso,
      entries: {
        bgmi: Array.isArray(raw.leaderboard?.entries?.bgmi)
          ? raw.leaderboard.entries.bgmi
          : defaults.leaderboard.entries.bgmi,
        freefire: Array.isArray(raw.leaderboard?.entries?.freefire)
          ? raw.leaderboard.entries.freefire
          : defaults.leaderboard.entries.freefire,
      },
    },
  };
}

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function readTournamentState(): Promise<TournamentState> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("tournament_state")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      console.error("[supabase] readTournamentState error:", error.message);
      throw new Error("Database error while loading tournament state.");
    }
    if (!data) {
      return getDefaultTournamentState();
    }
    return normalizeState({
      announcement: data.announcement as AnnouncementState,
      bgmiEntryMode: data.bgmi_entry_mode as "individual" | "squad",
      rooms: data.rooms as Record<GameId, RoomCredentialState>,
      freefireScoring: data.freefire_scoring as ScoringRules | undefined,
      freefireMatches: data.freefire_matches as FreeFireMatchRecord[] | undefined,
      leaderboard: {
        lastUpdatedIso: (data.leaderboard_last_updated_iso as string | null) ?? null,
        entries: (data.leaderboard_entries as Record<GameId, LeaderboardEntryInput[]>) ?? {
          bgmi: [],
          freefire: [],
        },
      },
    });
  }

  ensureDir();
  if (!fs.existsSync(STATE_PATH)) {
    return getDefaultTournamentState();
  }
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_PATH, "utf8")) as Partial<TournamentState>;
    return normalizeState(raw);
  } catch {
    return getDefaultTournamentState();
  }
}

export async function writeTournamentState(state: TournamentState): Promise<TournamentState> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("tournament_state").upsert(
      {
        id: 1,
        announcement: state.announcement,
        bgmi_entry_mode: state.bgmiEntryMode,
        rooms: state.rooms,
        freefire_scoring: state.freefireScoring ?? null,
        freefire_matches: state.freefireMatches ?? [],
        leaderboard_last_updated_iso: state.leaderboard.lastUpdatedIso,
        leaderboard_entries: state.leaderboard.entries,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) {
      console.error("[supabase] writeTournamentState error:", error.message);
      throw new Error("Could not save tournament state to database.");
    }
    return state;
  }

  ensureDir();
  const tmpPath = path.join(DATA_DIR, `tournament-state.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, STATE_PATH);
  return state;
}

const EXTRA_FREEFIRE_TEAMS: { squadName: string; tag?: string }[] = [
  { squadName: "Team Neev" },
];

export async function getRegisteredFreeFireTeams(): Promise<{ squadName: string; tag?: string }[]> {
  const records = await readRegistrations();
  const seen = new Set<string>();
  const out: { squadName: string; tag?: string }[] = [];

  for (const r of records) {
    if (r.game !== "freefire") continue;
    const squadName = (r.squadName || r.fullName || "").trim();
    const key = squadName.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      squadName,
      tag: r.squadTag?.trim().toUpperCase() || undefined,
    });
  }

  // Keep manually-added non-registered teams (e.g. Team Neev) on leaderboard & Add Match slots
  for (const extra of EXTRA_FREEFIRE_TEAMS) {
    const key = extra.squadName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ squadName: extra.squadName.trim(), tag: extra.tag });
  }

  return out;
}

export async function getRegisteredFreeFireRosters(): Promise<RegisteredTeamRoster[]> {
  const records = await readRegistrations();
  return records
    .filter((r) => r.game === "freefire" && (r.squadName || r.fullName))
    .map((r) => {
      const players: RegisteredRosterPlayer[] = [];
      if (Array.isArray(r.players)) {
        for (const p of r.players) {
          if (p && (p.fullName || p.ign || p.uid)) {
            players.push({
              fullName: String(p.fullName ?? "").trim(),
              ign: String(p.ign ?? "").trim(),
              uid: String(p.uid ?? "").trim(),
            });
          }
        }
      }
      if (r.substitute && (r.substitute.fullName || r.substitute.ign || r.substitute.uid)) {
        players.push({
          fullName: String(r.substitute.fullName ?? "").trim(),
          ign: String(r.substitute.ign ?? "").trim(),
          uid: String(r.substitute.uid ?? "").trim(),
        });
      }
      if (players.length === 0 && (r.fullName || r.ign || r.uid)) {
        players.push({
          fullName: String(r.fullName ?? "").trim(),
          ign: String(r.ign ?? "").trim(),
          uid: String(r.uid ?? "").trim(),
        });
      }
      return {
        ticketId: r.ticketId,
        squadName: (r.squadName || r.fullName).trim(),
        tag: r.squadTag?.trim().toUpperCase() || undefined,
        players,
      };
    });
}

export async function syncFreeFirePointsFromRegistrations(): Promise<TournamentState> {
  const current = await readTournamentState();
  const scoring = current.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring!;
  const registeredTeams = await getRegisteredFreeFireTeams();
  const currentEntries = current.leaderboard.entries.freefire ?? [];
  const rebuilt =
    (current.freefireMatches?.length ?? 0) === 0 && currentEntries.length > 0
      ? mergeRegisteredIntoEntries(currentEntries, registeredTeams)
      : buildEntriesFromMatches(current.freefireMatches ?? [], scoring, registeredTeams);
  const next: TournamentState = {
    ...current,
    leaderboard: {
      lastUpdatedIso: current.leaderboard.lastUpdatedIso ?? new Date().toISOString(),
      entries: {
        bgmi: current.leaderboard.entries.bgmi,
        freefire: rebuilt,
      },
    },
  };
  return writeTournamentState(next);
}

export function mergeRegisteredIntoEntries(
  existing: LeaderboardEntryInput[],
  registeredTeams: { squadName: string; tag?: string }[]
): LeaderboardEntryInput[] {
  const seen = new Set(existing.map((e) => e.squadName.trim().toLowerCase()));
  const out = [...existing];
  for (const reg of registeredTeams) {
    const key = reg.squadName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `ff-reg-${key.replace(/[^a-z0-9]+/g, "-")}`,
      squadName: reg.squadName.trim(),
      tag: reg.tag,
      matchesPlayed: 0,
      placements: [],
      eliminations: 0,
      penalties: 0,
      highestSingleMatchElims: 0,
    });
  }
  return out;
}
