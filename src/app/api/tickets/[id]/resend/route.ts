import { NextResponse } from "next/server";
import { EVENT_CONFIG } from "@/config/event";
import { findRegistrationById, getAdminPin, saveEmailStatus } from "@/lib/store";
import { sendTicketEmail } from "@/lib/mailer";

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

export async function POST(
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
  const record = await findRegistrationById(decodeURIComponent(id));
  if (!record) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  const emailStatus = await sendTicketEmail(record, resolveOrigin(req));
  await saveEmailStatus(record.ticketId, emailStatus);
  return NextResponse.json({ ok: emailStatus.sent, emailStatus });
}
