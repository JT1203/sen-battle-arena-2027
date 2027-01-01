import { NextResponse } from "next/server";
import { EVENT_CONFIG, type GameId } from "@/config/event";
import { createRegistration, saveEmailStatus } from "@/lib/store";
import { sendTicketEmail } from "@/lib/mailer";
import { syncFreeFirePointsFromRegistrations } from "@/lib/tournament-state";
import { toPublicTicket, type RosterPlayer } from "@/lib/tickets";
import { isRegistrationCurrentlyOpen } from "@/lib/registration-window";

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

function isValidPhone(val: string): boolean {
  const digits = val.replace(/\D/g, "");
  return digits.length === 10 || (digits.length === 12 && digits.startsWith("91"));
}

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export async function POST(req: Request) {
  if (!isRegistrationCurrentlyOpen()) {
    return NextResponse.json(
      { error: "Registration closed at 12:00 AM IST on 02 January 2027." },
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

  const collegeId = String(body.collegeId ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const email = String(body.email ?? "").trim();
  const acceptedRules = Boolean(body.acceptedRules);

  if (!isValidPhone(phone)) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit Indian mobile/WhatsApp number." },
      { status: 400 }
    );
  }
  if (email && !isValidEmail(email)) {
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

  // Squad validation for both BGMI and Free Fire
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

  const fullName = String(body.fullName ?? "").trim() || players[0].fullName;

  const result = await createRegistration({
    game: game as GameId,
    entryType: "squad",
    fullName,
    collegeId,
    phone,
    email,
    squadName,
    squadTag: squadTag || undefined,
    players,
    substitute: null,
  });

  if (!result.record) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  // Auto-add newly registered Free Fire squads to the live points table (M = 0, Pts = 0)
  if (result.record.game === "freefire") {
    try {
      await syncFreeFirePointsFromRegistrations();
    } catch {
      // Never block ticket generation if state sync fails
    }
  }

  let emailStatusResponse = null;
  if (email) {
    const emailStatus = await sendTicketEmail(result.record, resolveOrigin(req));
    await saveEmailStatus(result.record.ticketId, emailStatus);
    emailStatusResponse = {
      sent: emailStatus.sent,
      mode: emailStatus.mode,
      to: emailStatus.to,
      from: "",
    };
  }

  return NextResponse.json(
    {
      ticket: toPublicTicket(result.record),
      emailStatus: emailStatusResponse,
    },
    { status: 201 }
  );
}
