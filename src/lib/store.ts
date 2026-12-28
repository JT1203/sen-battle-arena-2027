import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { type GameId } from "@/config/event";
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

export function readRegistrations(): RegistrationRecord[] {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRegistrations(records: RegistrationRecord[]): void {
  ensureStore();
  const tmpPath = path.join(DATA_DIR, `registrations.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(records, null, 2), "utf8");
  fs.renameSync(tmpPath, STORE_PATH);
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

export function createRegistration(input: CreateRegistrationInput): {
  record?: RegistrationRecord;
  error?: string;
  status: number;
} {
  const records = readRegistrations();
  const existingIds = new Set(records.map((r) => r.ticketId));
  const cleanPhone = input.phone.replace(/\D/g, "").slice(-10);
  const cleanCollegeId = input.collegeId.trim().toUpperCase();
  const resolvedEntryType: "individual" | "squad" = input.entryType ?? "squad";

  // Prevent duplicate entries for the same game by college ID (if provided), phone, or squad name
  const duplicate = records.find((r) => {
    if (r.game !== input.game) return false;
    if (
      cleanCollegeId &&
      r.collegeId.trim().toUpperCase() === cleanCollegeId
    ) {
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

  records.unshift(record);
  writeRegistrations(records);

  return { record, status: 201 };
}

export function findRegistrationById(ticketId: string): RegistrationRecord | null {
  const normalized = ticketId.trim().toUpperCase();
  const records = readRegistrations();
  return records.find((r) => r.ticketId.toUpperCase() === normalized) ?? null;
}

export function setCheckInStatus(
  ticketId: string,
  checkedIn: boolean
): RegistrationRecord | null {
  const normalized = ticketId.trim().toUpperCase();
  const records = readRegistrations();
  const idx = records.findIndex((r) => r.ticketId.toUpperCase() === normalized);
  if (idx === -1) return null;

  records[idx] = {
    ...records[idx],
    checkedIn,
    checkedInAt: checkedIn ? new Date().toISOString() : null,
  };

  writeRegistrations(records);
  return records[idx];
}

export function saveEmailStatus(
  ticketId: string,
  emailStatus: EmailSendResult
): RegistrationRecord | null {
  const normalized = ticketId.trim().toUpperCase();
  const records = readRegistrations();
  const idx = records.findIndex((r) => r.ticketId.toUpperCase() === normalized);
  if (idx === -1) return null;

  records[idx] = {
    ...records[idx],
    emailLog: {
      sent: emailStatus.sent,
      mode: emailStatus.mode,
      from: emailStatus.from,
      sentAt: new Date().toISOString(),
      previewUrl: emailStatus.previewUrl,
      error: emailStatus.error,
    },
  };

  writeRegistrations(records);
  return records[idx];
}

export function deleteRegistration(ticketId: string): boolean {
  const normalized = ticketId.trim().toUpperCase();
  const records = readRegistrations();
  const next = records.filter((r) => r.ticketId.toUpperCase() !== normalized);
  if (next.length === records.length) return false;
  writeRegistrations(next);
  return true;
}
