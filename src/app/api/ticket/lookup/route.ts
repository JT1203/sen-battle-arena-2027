import { NextResponse } from "next/server";
import { readRegistrations } from "@/lib/store";
import { toPublicTicket } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const phoneDigits = String(body.phone ?? "").replace(/\D/g, "").slice(-10);
  const collegeId = String(body.collegeId ?? "").trim().toUpperCase();

  if (phoneDigits.length !== 10 || collegeId.length < 2) {
    return NextResponse.json(
      { error: "Enter both your registered 10-digit mobile number and college ID." },
      { status: 400 }
    );
  }

  const records = readRegistrations();
  const matches = records.filter(
    (r) =>
      r.phone.replace(/\D/g, "").slice(-10) === phoneDigits &&
      r.collegeId.trim().toUpperCase() === collegeId
  );

  if (matches.length === 0) {
    return NextResponse.json(
      { error: "No ticket matched that mobile number and college ID." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    tickets: matches.map(toPublicTicket),
  });
}
