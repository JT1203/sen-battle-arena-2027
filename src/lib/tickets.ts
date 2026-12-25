import { type GameId } from "@/config/event";

export interface RosterPlayer {
  fullName: string;
  ign: string;
  uid: string;
}

export interface RegistrationRecord {
  ticketId: string;
  verifyCode: string;
  game: GameId;
  entryType: "individual" | "squad";
  createdAt: string;
  // Shared contact / captain info
  fullName: string;
  collegeId: string;
  phone: string;
  email: string;
  // BGMI individual fields
  ign?: string;
  uid?: string;
  // Free Fire squad fields
  squadName?: string;
  squadTag?: string;
  players?: RosterPlayer[];
  substitute?: RosterPlayer | null;
  // Gate check-in state
  checkedIn: boolean;
  checkedInAt: string | null;
  // Admin-only email dispatch log (never exposed in PublicTicketView)
  emailLog?: {
    sent: boolean;
    mode: "smtp" | "temp-ethereal" | "failed";
    from: string;
    sentAt: string;
    previewUrl?: string;
    error?: string;
  } | null;
}

export interface PublicTicketView {
  ticketId: string;
  verifyCode: string;
  game: GameId;
  entryType: "individual" | "squad";
  createdAt: string;
  fullName: string;
  collegeId: string;
  phoneMasked: string;
  ign?: string;
  uid?: string;
  squadName?: string;
  squadTag?: string;
  players?: RosterPlayer[];
  substitute?: RosterPlayer | null;
  checkedIn: boolean;
  checkedInAt: string | null;
}

export interface EmailSendResult {
  sent: boolean;
  mode: "smtp" | "temp-ethereal" | "failed";
  to: string;
  from: string;
  messageId?: string;
  previewUrl?: string;
  error?: string;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "••••••";
  return `${digits.slice(0, 2)}••••${digits.slice(-4)}`;
}

export function toPublicTicket(record: RegistrationRecord): PublicTicketView {
  return {
    ticketId: record.ticketId,
    verifyCode: record.verifyCode,
    game: record.game,
    entryType: record.entryType,
    createdAt: record.createdAt,
    fullName: record.fullName,
    collegeId: record.collegeId,
    phoneMasked: maskPhone(record.phone),
    ign: record.ign,
    uid: record.uid,
    squadName: record.squadName,
    squadTag: record.squadTag,
    players: record.players,
    substitute: record.substitute,
    checkedIn: record.checkedIn,
    checkedInAt: record.checkedInAt,
  };
}

export function buildVerifyUrl(
  origin: string,
  ticketId: string,
  verifyCode: string
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}/verify/${encodeURIComponent(ticketId)}?code=${encodeURIComponent(verifyCode)}`;
}
