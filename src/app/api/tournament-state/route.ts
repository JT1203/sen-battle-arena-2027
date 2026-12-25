import { NextResponse } from "next/server";
import { findRegistrationById, getAdminPin, verifyTicketCode } from "@/lib/store";
import {
  readTournamentState,
  writeTournamentState,
  type AnnouncementLevel,
  type TournamentState,
} from "@/lib/tournament-state";
import { type GameId, type LeaderboardEntryInput } from "@/config/event";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeLeaderboardEntries(input: unknown): LeaderboardEntryInput[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item, idx) => {
      const o = (item ?? {}) as Record<string, unknown>;
      const squadName = String(o.squadName ?? "").trim();
      if (!squadName) return null;
      const placementsRaw = Array.isArray(o.placements)
        ? o.placements
        : typeof o.placements === "string"
        ? o.placements
            .split(",")
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n) && n > 0)
        : [];
      return {
        id: String(o.id || `entry-${Date.now()}-${idx}`),
        squadName,
        tag: o.tag ? String(o.tag).trim().toUpperCase().slice(0, 6) : undefined,
        matchesPlayed: Math.max(0, Number(o.matchesPlayed ?? placementsRaw.length) || 0),
        placements: placementsRaw.map((n) => Math.max(1, Math.floor(Number(n)))),
        placementPointsOverride:
          typeof o.placementPointsOverride === "number" && Number.isFinite(o.placementPointsOverride)
            ? o.placementPointsOverride
            : undefined,
        eliminations: Math.max(0, Math.floor(Number(o.eliminations ?? 0) || 0)),
        penalties: Math.max(0, Math.floor(Number(o.penalties ?? 0) || 0)),
      } as LeaderboardEntryInput;
    })
    .filter((x): x is LeaderboardEntryInput => x !== null);
}

export async function GET(req: Request) {
  const state = readTournamentState();
  const url = new URL(req.url);
  const adminPin = req.headers.get("x-admin-pin") ?? "";
  const isAdmin = adminPin === getAdminPin();

  if (isAdmin) {
    return NextResponse.json({ isAdmin: true, state });
  }

  // Optional checked-in ticket verification to reveal room credentials for that game
  const ticketId = url.searchParams.get("ticketId") ?? "";
  const code = url.searchParams.get("code") ?? "";
  let allowedGame: GameId | null = null;
  if (ticketId && code) {
    const rec = findRegistrationById(ticketId);
    if (rec && rec.checkedIn && verifyTicketCode(rec, code)) {
      allowedGame = rec.game;
    }
  }

  const publicRooms = {
    bgmi:
      allowedGame === "bgmi" && state.rooms.bgmi.published
        ? state.rooms.bgmi
        : {
            ...state.rooms.bgmi,
            roomId: "",
            password: "",
          },
    freefire:
      allowedGame === "freefire" && state.rooms.freefire.published
        ? state.rooms.freefire
        : {
            ...state.rooms.freefire,
            roomId: "",
            password: "",
          },
  };

  return NextResponse.json({
    isAdmin: false,
    roomAccessGame: allowedGame,
    state: {
      announcement: state.announcement,
      bgmiEntryMode: state.bgmiEntryMode,
      rooms: publicRooms,
      leaderboard: state.leaderboard,
    },
  });
}

export async function PUT(req: Request) {
  const adminPin = req.headers.get("x-admin-pin") ?? "";
  if (adminPin !== getAdminPin()) {
    return NextResponse.json({ error: "Invalid organiser PIN." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const current = readTournamentState();
  const next: TournamentState = { ...current };
  const nowIso = new Date().toISOString();

  if (body.announcement && typeof body.announcement === "object") {
    const a = body.announcement as Record<string, unknown>;
    const level: AnnouncementLevel =
      a.level === "live" || a.level === "urgent" ? a.level : "info";
    next.announcement = {
      enabled: Boolean(a.enabled),
      message: String(a.message ?? "").trim().slice(0, 260),
      level,
      updatedAt: nowIso,
    };
  }

  if (body.bgmiEntryMode === "individual" || body.bgmiEntryMode === "squad") {
    next.bgmiEntryMode = body.bgmiEntryMode;
  }

  if (body.rooms && typeof body.rooms === "object") {
    const r = body.rooms as Record<string, unknown>;
    (["bgmi", "freefire"] as GameId[]).forEach((gameId) => {
      if (r[gameId] && typeof r[gameId] === "object") {
        const g = r[gameId] as Record<string, unknown>;
        next.rooms[gameId] = {
          matchLabel: String(g.matchLabel ?? current.rooms[gameId].matchLabel).trim(),
          map: String(g.map ?? current.rooms[gameId].map).trim(),
          roomId: String(g.roomId ?? "").trim(),
          password: String(g.password ?? "").trim(),
          note: String(g.note ?? "").trim(),
          published: Boolean(g.published),
          updatedAt: nowIso,
        };
      }
    });
  }

  if (body.leaderboard && typeof body.leaderboard === "object") {
    const lb = body.leaderboard as Record<string, unknown>;
    const entries = (lb.entries ?? {}) as Record<string, unknown>;
    next.leaderboard = {
      lastUpdatedIso: nowIso,
      entries: {
        bgmi:
          entries.bgmi !== undefined
            ? sanitizeLeaderboardEntries(entries.bgmi)
            : current.leaderboard.entries.bgmi,
        freefire:
          entries.freefire !== undefined
            ? sanitizeLeaderboardEntries(entries.freefire)
            : current.leaderboard.entries.freefire,
      },
    };
  }

  const saved = writeTournamentState(next);
  return NextResponse.json({ ok: true, state: saved });
}
