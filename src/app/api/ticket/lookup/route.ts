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

  if (phoneDigits.length !== 10) {
    return NextResponse.json(
      { error: "Enter your registered 10-digit mobile number." },
      { status: 400 }
    );
  }

  const records = await readRegistrations();
  const matches = records.filter((r) => {
    const phoneMatch = r.phone.replace(/\D/g, "").slice(-10) === phoneDigits;
    if (!phoneMatch) return false;
    if (collegeId) {
      return r.collegeId.trim().toUpperCase() === collegeId;
    }
    return true;
  });

  if (matches.length === 0) {
    return NextResponse.json(
      { error: "No ticket matched that mobile number." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    tickets: matches.map(toPublicTicket),
  });
}
