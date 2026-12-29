import { NextResponse } from "next/server";
import { getAdminPin, readRegistrations } from "@/lib/store";
import { isSupabaseEnabled } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const pin = req.headers.get("x-admin-pin") ?? "";
  if (pin !== getAdminPin()) {
    return NextResponse.json(
      { error: "Invalid organiser PIN." },
      { status: 401 }
    );
  }

  let records;
  try {
    records = await readRegistrations();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error while loading registrations." },
      { status: 500 }
    );
  }
  const bgmiRecords = records.filter((r) => r.game === "bgmi");
  const ffRecords = records.filter((r) => r.game === "freefire");
  const totalPlayers =
    bgmiRecords.reduce((sum, r) => sum + (r.players?.length || 1), 0) +
    ffRecords.reduce((sum, r) => sum + (r.players?.length || 4), 0);

  const stats = {
    total: records.length,
    totalPlayers,
    checkedIn: records.filter((r) => r.checkedIn).length,
    pending: records.filter((r) => !r.checkedIn).length,
    bgmiCount: bgmiRecords.length,
    bgmiCheckedIn: bgmiRecords.filter((r) => r.checkedIn).length,
    freefireCount: ffRecords.length,
    freefireCheckedIn: ffRecords.filter((r) => r.checkedIn).length,
  };

  return NextResponse.json({
    stats,
    registrations: records,
    storageBackend: isSupabaseEnabled() ? "supabase" : "local-ephemeral",
  });
}
