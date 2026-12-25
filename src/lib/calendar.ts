import { EVENT_CONFIG } from "@/config/event";

function toIcsUtc(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcsText(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildEventIcs(): string {
  const { event, venue, brand } = EVENT_CONFIG;
  const now = toIcsUtc(new Date().toISOString());
  const start = toIcsUtc(event.startIso);
  const end = toIcsUtc(event.endIso);
  const description = [
    brand.tagline,
    `Games: ${event.gamesSummary}`,
    `Venue: ${venue.fullAddress}`,
    "Carry your valid college photo ID card and scannable QR entry ticket.",
  ].join("\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sarvodaya College Rajkot//SEN Battle Arena 2027//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:sen-battle-arena-2027@sarvodayacollege.rajkot`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcsText(event.name)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(venue.fullAddress)}`,
    `GEO:${venue.latitude};${venue.longitude}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`${event.name} starts in 1 hour at ${venue.collegeName}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadEventCalendar(): void {
  const ics = buildEventIcs();
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "SEN-Battle-Arena-2027.ics";
  a.click();
  URL.revokeObjectURL(url);
}
