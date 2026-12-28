"use client";

import { useEffect, useState } from "react";
import { type GameId, type LeaderboardEntryInput, type ScoringRules } from "@/config/event";
import { type FreeFireMatchRecord } from "@/lib/scoring";

export interface AnnouncementData {
  enabled: boolean;
  message: string;
  level: "info" | "live" | "urgent";
}

export interface PublicTournamentState {
  announcement?: AnnouncementData;
  bgmiEntryMode?: "individual" | "squad";
  freefireScoring?: ScoringRules;
  freefireMatches?: FreeFireMatchRecord[];
  freefirePublishedMatchCount?: number | null;
  leaderboard?: {
    lastUpdatedIso?: string | null;
    entries?: Record<GameId, LeaderboardEntryInput[]>;
  };
}

let cachedState: PublicTournamentState | null = null;
let inFlight: Promise<PublicTournamentState | null> | null = null;
let pollTimer: number | null = null;
const listeners = new Set<(state: PublicTournamentState) => void>();

async function fetchTournamentState(): Promise<PublicTournamentState | null> {
  if (inFlight) return inFlight;

  inFlight = fetch("/api/tournament-state", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = await res.json();
      const next = (json?.state ?? null) as PublicTournamentState | null;
      if (next) {
        cachedState = next;
        listeners.forEach((fn) => fn(next));
      }
      return next;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export async function refreshTournamentState(): Promise<PublicTournamentState | null> {
  return fetchTournamentState();
}

function ensurePolling() {
  if (pollTimer !== null || typeof window === "undefined") return;
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      void fetchTournamentState();
    }
  }, 15_000);
}

function stopPollingIfUnused() {
  if (listeners.size === 0 && pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

export function useTournamentState(): PublicTournamentState | null {
  const [state, setState] = useState<PublicTournamentState | null>(cachedState);

  useEffect(() => {
    const onUpdate = (next: PublicTournamentState) => setState(next);
    listeners.add(onUpdate);
    ensurePolling();

    if (!cachedState) {
      void fetchTournamentState();
    }

    return () => {
      listeners.delete(onUpdate);
      stopPollingIfUnused();
    };
  }, []);

  return state;
}
