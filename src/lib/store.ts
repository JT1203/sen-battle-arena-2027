import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { type GameId } from "@/config/event";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  type EmailSendResult,
  type RegistrationRecord,
  type RosterPlayer,
} from "@/lib/tickets";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "registrations.json");

const TICKET_SECRET =
  process.env.TICKET_SECRET || "sen-arena-battle-2027-local-signing-key";

export function getAdminPin(): string {
  return process.env.ADMIN_PIN || "2027";
}

function ensureStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, "[]\n", "utf8");
  }
}

function readLocalRegistrations(): RegistrationRecord[] {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRegistrations(records: RegistrationRecord[]): void {
  ensureStore();
  const tmpPath = path.join(DATA_DIR, `registrations.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(records, null, 2), "utf8");
  fs.renameSync(tmpPath, STORE_PATH);
}

interface DbRegistrationRow {
  ticket_id: string;
  verify_code: string;
  game: GameId;
  entry_type: "individual" | "squad";
  created_at: string;
  full_name: string;
  college_id: string;
  phone: string;
  email: string;
  ign: string | null;
  uid: string | null;
  squad_name: string | null;
  squad_tag: string | null;
  players: RosterPlayer[] | null;
  substitute: RosterPlayer | null;
  checked_in: boolean;
  checked_in_at: string | null;
  email_log: RegistrationRecord["emailLog"] | null;
}

function fromDbRow(row: DbRegistrationRow): RegistrationRecord {
  return {
    ticketId: row.ticket_id,
    verifyCode: row.verify_code,
    game: row.game,
    entryType: row.entry_type,
    createdAt: row.created_at,
    fullName: row.full_name,
    collegeId: row.college_id ?? "",
    phone: row.phone,
    email: row.email ?? "",
    ign: row.ign ?? undefined,
    uid: row.uid ?? undefined,
    squadName: row.squad_name ?? undefined,
    squadTag: row.squad_tag ?? undefined,
    players: Array.isArray(row.players) ? row.players : undefined,
    substitute: row.substitute ?? null,
    checkedIn: Boolean(row.checked_in),
    checkedInAt: row.checked_in_at ?? null,
    emailLog: row.email_log ?? null,
  };
}

function toDbRow(record: RegistrationRecord): DbRegistrationRow {
  return {
    ticket_id: record.ticketId,
    verify_code: record.verifyCode,
    game: record.game,
    entry_type: record.entryType,
    created_at: record.createdAt,
    full_name: record.fullName,
    college_id: record.collegeId ?? "",
    phone: record.phone,
    email: record.email ?? "",
    ign: record.ign ?? null,
    uid: record.uid ?? null,
    squad_name: record.squadName ?? null,
    squad_tag: record.squadTag ?? null,
    players: record.players ?? null,
    substitute: record.substitute ?? null,
    checked_in: record.checkedIn,
    checked_in_at: record.checkedInAt,
    email_log: record.emailLog ?? null,
  };
}

export async function readRegistrations(): Promise<RegistrationRecord[]> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return readLocalRegistrations();
  }
  const { data, error } = await sb
    .from("registrations")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[supabase] readRegistrations error:", error.message);
    throw new Error("Database error while loading registrations.");
  }
  return ((data ?? []) as DbRegistrationRow[]).map(fromDbRow);
}

export function computeVerifyCode(ticketId: string, game: GameId, collegeId: string): string {
  return crypto
    .createHmac("sha256", TICKET_SECRET)
    .update(`${ticketId}|${game}|${collegeId.trim().toUpperCase()}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
}

export function verifyTicketCode(record: RegistrationRecord, code: string): boolean {
  const expected = computeVerifyCode(record.ticketId, record.game, record.collegeId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(code.trim().toUpperCase(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function generateTicketId(game: GameId, existingIds: Set<string>): string {
  const prefix = game === "bgmi" ? "SEN27-BG" : "SEN27-FF";
  for (let i = 0; i < 50; i++) {
    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const candidate = `${prefix}-${code}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export interface CreateRegistrationInput {
  game: GameId;
  entryType?: "individual" | "squad";
  fullName: string;
  collegeId: string;
  phone: string;
  email: string;
  ign?: string;
  uid?: string;
  squadName?: string;
  squadTag?: string;
  players?: RosterPlayer[];
  substitute?: RosterPlayer | null;
}

export async function createRegistration(input: CreateRegistrationInput): Promise<{
  record?: RegistrationRecord;
  error?: string;
  status: number;
}> {
  const records = await readRegistrations();
  const existingIds = new Set(records.map((r) => r.ticketId));
  const cleanPhone = input.phone.replace(/\D/g, "").slice(-10);
  const cleanCollegeId = input.collegeId.trim().toUpperCase();
  const resolvedEntryType: "individual" | "squad" = input.entryType ?? "squad";

  const duplicate = records.find((r) => {
    if (r.game !== input.game) return false;
    if (cleanCollegeId && r.collegeId.trim().toUpperCase() === cleanCollegeId) {
      return true;
    }
    if (r.phone.replace(/\D/g, "").slice(-10) === cleanPhone) return true;
    if (
      resolvedEntryType === "squad" &&
      input.squadName &&
      r.squadName &&
      r.squadName.trim().toLowerCase() === input.squadName.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  });

  if (duplicate) {
    return {
      error:
        resolvedEntryType === "squad"
          ? `A ${input.game === "freefire" ? "Free Fire" : "BGMI"} squad registration already exists for this squad name or phone number (Ticket: ${duplicate.ticketId}).`
          : `A BGMI registration already exists for this phone number (Ticket: ${duplicate.ticketId}).`,
      status: 409,
    };
  }

  const ticketId = generateTicketId(input.game, existingIds);
  const verifyCode = computeVerifyCode(ticketId, input.game, cleanCollegeId);

  const record: RegistrationRecord = {
    ticketId,
    verifyCode,
    game: input.game,
    entryType: resolvedEntryType,
    createdAt: new Date().toISOString(),
    fullName: input.fullName.trim(),
    collegeId: cleanCollegeId,
    phone: cleanPhone,
    email: input.email.trim().toLowerCase(),
    ign: input.ign?.trim(),
    uid: input.uid?.trim(),
    squadName: input.squadName?.trim(),
    squadTag: input.squadTag?.trim().toUpperCase(),
    players: input.players?.map((p) => ({
      fullName: p.fullName.trim(),
      ign: p.ign.trim(),
      uid: p.uid.trim(),
    })),
    substitute: input.substitute
      ? {
          fullName: input.substitute.fullName.trim(),
          ign: input.substitute.ign.trim(),
          uid: input.substitute.uid.trim(),
        }
      : null,
    checkedIn: false,
    checkedInAt: null,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("registrations").insert(toDbRow(record));
    if (error) {
      if (error.code === "23505") {
        return {
          error: `A ${input.game === "freefire" ? "Free Fire" : "BGMI"} squad registration already exists for this squad name or phone number.`,
          status: 409,
        };
      }
      console.error("[supabase] createRegistration error:", error.message);
      return { error: "Could not save registration to database.", status: 500 };
    }
    return { record, status: 201 };
  }

  records.unshift(record);
  writeLocalRegistrations(records);
  return { record, status: 201 };
}

export async function findRegistrationById(ticketId: string): Promise<RegistrationRecord | null> {
  const normalized = ticketId.trim().toUpperCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("registrations")
      .select("*")
      .eq("ticket_id", normalized)
      .maybeSingle();
    if (error) {
      console.error("[supabase] findRegistrationById error:", error.message);
      return null;
    }
    return data ? fromDbRow(data as DbRegistrationRow) : null;
  }

  const records = readLocalRegistrations();
  return records.find((r) => r.ticketId.toUpperCase() === normalized) ?? null;
}

export async function setCheckInStatus(
  ticketId: string,
  checkedIn: boolean
): Promise<RegistrationRecord | null> {
  const normalized = ticketId.trim().toUpperCase();
  const checkedInAt = checkedIn ? new Date().toISOString() : null;
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data, error } = await sb
      .from("registrations")
      .update({ checked_in: checkedIn, checked_in_at: checkedInAt })
      .eq("ticket_id", normalized)
      .select("*")
      .maybeSingle();
    if (error) {
      console.error("[supabase] setCheckInStatus error:", error.message);
      return null;
    }
    return data ? fromDbRow(data as DbRegistrationRow) : null;
  }

  const records = readLocalRegistrations();
  const idx = records.findIndex((r) => r.ticketId.toUpperCase() === normalized);
  if (idx === -1) return null;

  records[idx] = {
    ...records[idx],
    checkedIn,
    checkedInAt,
  };
  writeLocalRegistrations(records);
  return records[idx];
}

export async function saveEmailStatus(
  ticketId: string,
  emailStatus: EmailSendResult
): Promise<RegistrationRecord | null> {
  const normalized = ticketId.trim().toUpperCase();
  const emailLog: NonNullable<RegistrationRecord["emailLog"]> = {
    sent: emailStatus.sent,
    mode: emailStatus.mode,
    from: emailStatus.from,
    sentAt: new Date().toISOString(),
    previewUrl: emailStatus.previewUrl,
    error: emailStatus.error,
  };
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data, error } = await sb
      .from("registrations")
      .update({ email_log: emailLog })
      .eq("ticket_id", normalized)
      .select("*")
      .maybeSingle();
    if (error) {
      console.error("[supabase] saveEmailStatus error:", error.message);
      return null;
    }
    return data ? fromDbRow(data as DbRegistrationRow) : null;
  }

  const records = readLocalRegistrations();
  const idx = records.findIndex((r) => r.ticketId.toUpperCase() === normalized);
  if (idx === -1) return null;

  records[idx] = {
    ...records[idx],
    emailLog,
  };
  writeLocalRegistrations(records);
  return records[idx];
}

export async function deleteRegistration(ticketId: string): Promise<boolean> {
  const normalized = ticketId.trim().toUpperCase();
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data, error } = await sb
      .from("registrations")
      .delete()
      .eq("ticket_id", normalized)
      .select("ticket_id");
    if (error) {
      console.error("[supabase] deleteRegistration error:", error.message);
      return false;
    }
    return Array.isArray(data) && data.length > 0;
  }

  const records = readLocalRegistrations();
  const next = records.filter((r) => r.ticketId.toUpperCase() !== normalized);
  if (next.length === records.length) return false;
  writeLocalRegistrations(next);
  return true;
}
