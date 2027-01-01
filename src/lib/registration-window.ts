import { EVENT_CONFIG, type RegistrationStatus } from "@/config/event";

export function isRegistrationDeadlinePassed(nowMs: number = Date.now()): boolean {
  const deadlineMs = Date.parse(EVENT_CONFIG.registration.deadlineIso);
  if (!Number.isFinite(deadlineMs)) return false;
  return nowMs >= deadlineMs;
}

export function getEffectiveRegistrationStatus(nowMs: number = Date.now()): RegistrationStatus {
  if (
    EVENT_CONFIG.registration.status === "open" &&
    isRegistrationDeadlinePassed(nowMs)
  ) {
    return "closed";
  }
  return EVENT_CONFIG.registration.status;
}

export function isRegistrationCurrentlyOpen(nowMs: number = Date.now()): boolean {
  return getEffectiveRegistrationStatus(nowMs) === "open";
}
