import { NextResponse } from "next/server";
import { findRegistrationById, getAdminPin, verifyTicketCode } from "@/lib/store";
import { isSupabaseEnabled } from "@/lib/supabase-server";
import {
  buildEntriesFromMatches,
  getRegisteredFreeFireRosters,
  getRegisteredFreeFireTeams,
  mergeRegisteredIntoEntries,
  readTournamentState,
  writeTournamentState,
  type AnnouncementLevel,
  type FreeFireMatchRecord,
  type FreeFireMatchResult,
  type RegisteredTeamRoster,
  type TournamentState,
} from "@/lib/tournament-state";
import { EVENT_CONFIG, type GameId, type LeaderboardEntryInput, type ScoringRules } from "@/config/event";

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
        eliminations: Math.max(0, Math.round((Number(o.eliminations ?? 0) || 0) * 100) / 100),
        penalties: Math.max(0, Math.floor(Number(o.penalties ?? 0) || 0)),
      } as LeaderboardEntryInput;
    })
    .filter((x): x is LeaderboardEntryInput => x !== null);
}

function sanitizeScoringRules(input: unknown, fallback?: ScoringRules): ScoringRules | undefined {
  if (!input || typeof input !== "object") return fallback;
  const o = input as Record<string, unknown>;
  const elimRaw = Number(o.eliminationPoint);
  const eliminationPoint = Number.isFinite(elimRaw) && elimRaw >= 0 ? Math.min(20, Math.round(elimRaw * 10) / 10) : fallback?.eliminationPoint ?? 1;
  const placementPoints: Record<number, number> = {};
  if (o.placementPoints && typeof o.placementPoints === "object") {
    Object.entries(o.placementPoints as Record<string, unknown>).forEach(([k, v]) => {
      const rank = Math.floor(Number(k));
      const pts = Number(v);
      if (Number.isFinite(rank) && rank >= 1 && rank <= 20 && Number.isFinite(pts) && pts >= 0 && pts <= 100) {
        placementPoints[rank] = Math.round(pts * 10) / 10;
      }
    });
  }
  const finalPlacements =
    Object.keys(placementPoints).length > 0
      ? placementPoints
      : fallback?.placementPoints ?? {};
  const tieBreakers = Array.isArray(o.tieBreakers)
    ? o.tieBreakers.map((x) => String(x).trim()).filter(Boolean).slice(0, 8)
    : fallback?.tieBreakers ?? [];
  const note = typeof o.note === "string" ? o.note.trim().slice(0, 320) : fallback?.note ?? "";
  return { eliminationPoint, placementPoints: finalPlacements, tieBreakers, note };
}

function sanitizeFreeFireMatches(input: unknown): FreeFireMatchRecord[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((raw, idx) => {
      const m = (raw ?? {}) as Record<string, unknown>;
      const matchNumber = Math.max(1, Math.floor(Number(m.matchNumber ?? idx + 1) || idx + 1));
      const resultsRaw = Array.isArray(m.results) ? m.results : [];
      const results: FreeFireMatchResult[] = resultsRaw
        .map((rr) => {
          const o = (rr ?? {}) as Record<string, unknown>;
          const teamName = String(o.teamName ?? "").trim().slice(0, 40);
          if (!teamName) return null;
          return {
            teamName,
            tag: o.tag ? String(o.tag).trim().toUpperCase().slice(0, 6) : undefined,
            place: Math.min(20, Math.max(1, Math.floor(Number(o.place ?? 12) || 12))),
            kills: Math.min(200, Math.max(0, Math.floor(Number(o.kills ?? 0) || 0))),
          } as FreeFireMatchResult;
        })
        .filter((x): x is FreeFireMatchResult => x !== null);
      if (results.length === 0) return null;
      return {
        id: String(m.id || `match-${matchNumber}-${Date.now()}`),
        matchNumber,
        label: m.label ? String(m.label).trim().slice(0, 40) : undefined,
        createdAt: typeof m.createdAt === "string" ? m.createdAt : new Date().toISOString(),
        results,
      } as FreeFireMatchRecord;
    })
    .filter((x): x is FreeFireMatchRecord => x !== null)
    .sort((a, b) => a.matchNumber - b.matchNumber);
}

export async function GET(req: Request) {
  let state: TournamentState;
  try {
    state = await readTournamentState();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error while loading tournament state." },
      { status: 500 }
    );
  }
  const url = new URL(req.url);
  const adminPin = req.headers.get("x-admin-pin") ?? "";
  const isAdmin = adminPin === getAdminPin();

  // Always merge live Free Fire registrations while preserving manually-published Studio standings
  let registeredFreeFireTeams: { squadName: string; tag?: string }[] = [];
  let registeredFreeFireRosters: RegisteredTeamRoster[] = [];
  try {
    registeredFreeFireRosters = await getRegisteredFreeFireRosters();
    registeredFreeFireTeams = registeredFreeFireRosters.map((r) => ({
      squadName: r.squadName,
      tag: r.tag,
    }));
  } catch (err) {
    if (isAdmin) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Database error while loading registrations." },
        { status: 500 }
      );
    }
  }
  const activeScoring = state.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring!;
  const hasMatches = (state.freefireMatches?.length ?? 0) > 0;
  const savedFf = state.leaderboard.entries.freefire ?? [];
  const hasManualStudioRows = savedFf.some(
    (e) => typeof e.placementPointsOverride === "number" || (!hasMatches && e.matchesPlayed > 0)
  );
  const mergedFreeFireEntries = hasManualStudioRows
    ? mergeRegisteredIntoEntries(savedFf, registeredFreeFireTeams)
    : buildEntriesFromMatches(
        state.freefireMatches ?? [],
        activeScoring,
        registeredFreeFireTeams
      );
  const mergedLeaderboard = {
    lastUpdatedIso: state.leaderboard.lastUpdatedIso,
    entries: {
      bgmi: state.leaderboard.entries.bgmi,
      freefire: mergedFreeFireEntries,
    },
  };

  if (isAdmin) {
    return NextResponse.json({
      isAdmin: true,
      storageBackend: isSupabaseEnabled() ? "supabase" : "local-ephemeral",
      registeredFreeFireTeams,
      registeredFreeFireRosters,
      state: {
        ...state,
        leaderboard: mergedLeaderboard,
      },
    });
  }

  // Optional checked-in ticket verification to reveal room credentials for that game
  const ticketId = url.searchParams.get("ticketId") ?? "";
  const code = url.searchParams.get("code") ?? "";
  let allowedGame: GameId | null = null;
  if (ticketId && code) {
    const rec = await findRegistrationById(ticketId);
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
      freefireScoring: state.freefireScoring,
      freefireMatches: state.freefireMatches ?? [],
      leaderboard: mergedLeaderboard,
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

  let current: TournamentState;
  try {
    current = await readTournamentState();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error while reading tournament state before save." },
      { status: 500 }
    );
  }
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

  let scoringChanged = false;
  if (body.freefireScoring && typeof body.freefireScoring === "object") {
    next.freefireScoring = sanitizeScoringRules(
      body.freefireScoring,
      current.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring
    );
    scoringChanged = true;
  }

  let matchesChanged = false;
  if (body.freefireMatches !== undefined) {
    next.freefireMatches = sanitizeFreeFireMatches(body.freefireMatches);
    matchesChanged = true;
  }

  const activeScoring = next.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring!;
  if (matchesChanged || (scoringChanged && (next.freefireMatches?.length ?? 0) > 0 && !body.leaderboard)) {
    next.leaderboard = {
      lastUpdatedIso: nowIso,
      entries: {
        bgmi: current.leaderboard.entries.bgmi,
        freefire: buildEntriesFromMatches(
          next.freefireMatches ?? [],
          activeScoring,
          await getRegisteredFreeFireTeams()
        ),
      },
    };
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

  try {
    const saved = await writeTournamentState(next);
    return NextResponse.json({
      ok: true,
      storageBackend: isSupabaseEnabled() ? "supabase" : "local-ephemeral",
      state: saved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save tournament state to database." },
      { status: 500 }
    );
  }
}
