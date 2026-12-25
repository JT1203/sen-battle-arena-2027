import fs from "node:fs";
import path from "node:path";
import { EVENT_CONFIG, type GameId, type LeaderboardEntryInput } from "@/config/event";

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
  leaderboard: {
    lastUpdatedIso: string | null;
    entries: Record<GameId, LeaderboardEntryInput[]>;
  };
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
    bgmiEntryMode: "individual",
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
    leaderboard: {
      lastUpdatedIso: EVENT_CONFIG.leaderboard.lastUpdatedIso,
      entries: {
        bgmi: EVENT_CONFIG.leaderboard.entries.bgmi,
        freefire: EVENT_CONFIG.leaderboard.entries.freefire,
      },
    },
  };
}

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readTournamentState(): TournamentState {
  ensureDir();
  const defaults = getDefaultTournamentState();
  if (!fs.existsSync(STATE_PATH)) {
    return defaults;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_PATH, "utf8")) as Partial<TournamentState>;
    return {
      announcement: { ...defaults.announcement, ...(raw.announcement || {}) },
      bgmiEntryMode: raw.bgmiEntryMode === "squad" ? "squad" : "individual",
      rooms: {
        bgmi: { ...defaults.rooms.bgmi, ...(raw.rooms?.bgmi || {}) },
        freefire: { ...defaults.rooms.freefire, ...(raw.rooms?.freefire || {}) },
      },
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
  } catch {
    return defaults;
  }
}

export function writeTournamentState(state: TournamentState): TournamentState {
  ensureDir();
  const tmpPath = path.join(DATA_DIR, `tournament-state.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, STATE_PATH);
  return state;
}
