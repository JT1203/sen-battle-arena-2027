import { NextResponse } from "next/server";
import { findRegistrationById, verifyTicketCode } from "@/lib/store";
import { toPublicTicket } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";

  const record = await findRegistrationById(id);
  if (!record) {
    return NextResponse.json(
      { valid: false, error: "Ticket not found in official registration records." },
      { status: 404 }
    );
  }

  const signatureValid = code ? verifyTicketCode(record, code) : false;

  return NextResponse.json({
    valid: signatureValid || !code,
    signatureVerified: signatureValid,
    signatureMismatch: Boolean(code) && !signatureValid,
    ticket: toPublicTicket(record),
  });
}
