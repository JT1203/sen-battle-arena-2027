import { NextResponse } from "next/server";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { createRegistration, saveEmailStatus } from "@/lib/store";
import { readTournamentState } from "@/lib/tournament-state";
import { sendTicketEmail } from "@/lib/mailer";
import { toPublicTicket, type RosterPlayer } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveOrigin(req: Request): string {
  const originHeader = req.headers.get("origin");
  if (originHeader) return originHeader;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  if (host) return `${proto}://${host}`;
  return EVENT_CONFIG.siteUrl;
}

function isNonEmpty(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

function isValidPhone(val: string): boolean {
  const digits = val.replace(/\D/g, "");
  return digits.length === 10 || (digits.length === 12 && digits.startsWith("91"));
}

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export async function POST(req: Request) {
  if (EVENT_CONFIG.registration.status !== "open") {
    return NextResponse.json(
      { error: "Registration is currently closed." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const game = body.game;
  if (game !== "bgmi" && game !== "freefire") {
    return NextResponse.json(
      { error: "Please select either BGMI or Free Fire." },
      { status: 400 }
    );
  }

  const fullName = String(body.fullName ?? "").trim();
  const collegeId = String(body.collegeId ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const email = String(body.email ?? "").trim();
  const acceptedRules = Boolean(body.acceptedRules);

  if (fullName.length < 2) {
    return NextResponse.json(
      { error: "Please enter a valid full name (at least 2 characters)." },
      { status: 400 }
    );
  }
  if (collegeId.length < 2) {
    return NextResponse.json(
      { error: "Please enter your college roll number or student ID." },
      { status: 400 }
    );
  }
  if (!isValidPhone(phone)) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit Indian mobile/WhatsApp number." },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }
  if (!acceptedRules) {
    return NextResponse.json(
      { error: "Please agree to the tournament rules and fair play policy." },
      { status: 400 }
    );
  }

  const liveState = readTournamentState();
  const isSquadRegistration =
    game === "freefire" ||
    (game === "bgmi" && liveState.bgmiEntryMode === "squad");

  if (!isSquadRegistration) {
    const ign = String(body.ign ?? "").trim();
    const uid = String(body.uid ?? "").trim();

    if (ign.length < 2) {
      return NextResponse.json(
        { error: "Please enter your BGMI in-game name (IGN)." },
        { status: 400 }
      );
    }
    if (!/^\d{6,14}$/.test(uid)) {
      return NextResponse.json(
        { error: "Please enter a valid numeric BGMI UID (6–14 digits)." },
        { status: 400 }
      );
    }

    const result = createRegistration({
      game: "bgmi" as GameId,
      entryType: "individual",
      fullName,
      collegeId,
      phone,
      email,
      ign,
      uid,
    });

    if (!result.record) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const emailStatus = await sendTicketEmail(result.record, resolveOrigin(req));
    saveEmailStatus(result.record.ticketId, emailStatus);

    return NextResponse.json(
      {
        ticket: toPublicTicket(result.record),
        emailStatus: {
          sent: emailStatus.sent,
          mode: emailStatus.mode,
          to: emailStatus.to,
          from: "",
        },
      },
      { status: 201 }
    );
  }

  // Squad validation (Free Fire or BGMI when organiser switches BGMI to squad mode)
  const gameTitle = game === "freefire" ? "Free Fire" : "BGMI";
  const squadName = String(body.squadName ?? "").trim();
  const squadTag = String(body.squadTag ?? "").trim().slice(0, 6);
  const rawPlayers = Array.isArray(body.players) ? body.players : [];

  if (squadName.length < 2) {
    return NextResponse.json(
      { error: `Please enter a valid ${gameTitle} squad name.` },
      { status: 400 }
    );
  }

  if (rawPlayers.length !== 4) {
    return NextResponse.json(
      { error: `Please provide all 4 active ${gameTitle} squad players.` },
      { status: 400 }
    );
  }

  const players: RosterPlayer[] = [];
  const seenUids = new Set<string>();

  for (let i = 0; i < 4; i++) {
    const p = (rawPlayers[i] ?? {}) as Record<string, unknown>;
    const pName = String(p.fullName ?? "").trim();
    const pIgn = String(p.ign ?? "").trim();
    const pUid = String(p.uid ?? "").trim();

    if (pName.length < 2) {
      return NextResponse.json(
        { error: `Please enter the full name for Player ${i + 1}.` },
        { status: 400 }
      );
    }
    if (pIgn.length < 2) {
      return NextResponse.json(
        { error: `Please enter the in-game name (IGN) for Player ${i + 1}.` },
        { status: 400 }
      );
    }
    if (!/^\d{6,14}$/.test(pUid)) {
      return NextResponse.json(
        { error: `Please enter a valid numeric ${gameTitle} UID (6–14 digits) for Player ${i + 1}.` },
        { status: 400 }
      );
    }
    if (seenUids.has(pUid)) {
      return NextResponse.json(
        { error: `Duplicate ${gameTitle} UID detected for Player ${i + 1}. Every player needs a unique UID.` },
        { status: 400 }
      );
    }
    seenUids.add(pUid);
    players.push({ fullName: pName, ign: pIgn, uid: pUid });
  }

  let substitute: RosterPlayer | null = null;
  if (body.substitute && typeof body.substitute === "object") {
    const sub = body.substitute as Record<string, unknown>;
    const anySub = isNonEmpty(sub.fullName) || isNonEmpty(sub.ign) || isNonEmpty(sub.uid);
    if (anySub) {
      const sName = String(sub.fullName ?? "").trim();
      const sIgn = String(sub.ign ?? "").trim();
      const sUid = String(sub.uid ?? "").trim();
      if (sName.length < 2 || sIgn.length < 2 || !/^\d{6,14}$/.test(sUid)) {
        return NextResponse.json(
          { error: "Complete all Substitute fields (Name, IGN & 6–14 digit UID) or leave them blank." },
          { status: 400 }
        );
      }
      if (seenUids.has(sUid)) {
        return NextResponse.json(
          { error: "Substitute player UID must be different from active squad players." },
          { status: 400 }
        );
      }
      substitute = { fullName: sName, ign: sIgn, uid: sUid };
    }
  }

  const result = createRegistration({
    game: game as GameId,
    entryType: "squad",
    fullName,
    collegeId,
    phone,
    email,
    squadName,
    squadTag: squadTag || undefined,
    players,
    substitute,
  });

  if (!result.record) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const emailStatus = await sendTicketEmail(result.record, resolveOrigin(req));
  saveEmailStatus(result.record.ticketId, emailStatus);

  return NextResponse.json(
    {
      ticket: toPublicTicket(result.record),
      emailStatus: {
        sent: emailStatus.sent,
        mode: emailStatus.mode,
        to: emailStatus.to,
        from: "",
      },
    },
    { status: 201 }
  );
}
