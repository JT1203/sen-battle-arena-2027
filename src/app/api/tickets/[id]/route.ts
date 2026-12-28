import { NextResponse } from "next/server";
import { deleteRegistration, getAdminPin } from "@/lib/store";
import { syncFreeFirePointsFromRegistrations } from "@/lib/tournament-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const pin = req.headers.get("x-admin-pin") ?? "";
  if (pin !== getAdminPin()) {
    return NextResponse.json(
      { error: "Invalid organiser PIN." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const ticketId = decodeURIComponent(id).trim();
  if (!ticketId) {
    return NextResponse.json({ error: "Ticket ID is required." }, { status: 400 });
  }

  const deleted = await deleteRegistration(ticketId);
  if (!deleted) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  try {
    await syncFreeFirePointsFromRegistrations();
  } catch {
    // ignore sync error after delete
  }

  return NextResponse.json({ ok: true, deletedTicketId: ticketId.toUpperCase() });
}
