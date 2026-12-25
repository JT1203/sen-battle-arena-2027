import { type EventLifecycleStatus } from "@/config/event";

export interface CountdownState {
  status: EventLifecycleStatus;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  progressPercent: number;
}

export function getIstCountdown(
  startIso: string,
  endIso: string,
  nowMs: number = Date.now()
): CountdownState {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();

  if (nowMs >= endMs) {
    return {
      status: "completed",
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      progressPercent: 100,
    };
  }

  if (nowMs >= startMs) {
    const totalDuration = Math.max(1, endMs - startMs);
    const elapsed = Math.min(totalDuration, nowMs - startMs);
    const remaining = Math.max(0, endMs - nowMs);
    return {
      status: "live",
      days: Math.floor(remaining / 86_400_000),
      hours: Math.floor((remaining % 86_400_000) / 3_600_000),
      minutes: Math.floor((remaining % 3_600_000) / 60_000),
      seconds: Math.floor((remaining % 60_000) / 1_000),
      progressPercent: Math.round((elapsed / totalDuration) * 100),
    };
  }

  const diff = Math.max(0, startMs - nowMs);
  return {
    status: "upcoming",
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1_000),
    progressPercent: 0,
  };
}

export function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

export function formatIstTimestamp(iso: string): string {
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(iso)) + " IST"
    );
  } catch {
    return iso;
  }
}
