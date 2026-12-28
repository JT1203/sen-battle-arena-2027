import { NextResponse } from "next/server";
import {
  findRegistrationById,
  getAdminPin,
  setCheckInStatus,
  verifyTicketCode,
} from "@/lib/store";
import { toPublicTicket } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const pin = String(body.pin ?? "");
  if (pin !== getAdminPin()) {
    return NextResponse.json(
      { error: "Invalid organiser PIN. Entry check-in denied." },
      { status: 401 }
    );
  }

  const ticketId = String(body.ticketId ?? "").trim();
  const code = String(body.code ?? "").trim();
  const checkedIn = body.checkedIn !== false;

  if (!ticketId) {
    return NextResponse.json(
      { error: "Ticket ID is required." },
      { status: 400 }
    );
  }

  const existing = await findRegistrationById(ticketId);
  if (!existing) {
    return NextResponse.json(
      { error: "No ticket found with that ID." },
      { status: 404 }
    );
  }

  if (code && !verifyTicketCode(existing, code)) {
    return NextResponse.json(
      { error: "QR security signature mismatch. Possible forged ticket." },
      { status: 403 }
    );
  }

  const updated = await setCheckInStatus(existing.ticketId, checkedIn);
  if (!updated) {
    return NextResponse.json({ error: "Could not update check-in status." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    ticket: toPublicTicket(updated),
  });
}
