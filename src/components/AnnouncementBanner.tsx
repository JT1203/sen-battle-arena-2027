"use client";

import React, { useEffect, useState } from "react";
import { Radio, AlertTriangle, Megaphone, X } from "lucide-react";

interface AnnouncementData {
  enabled: boolean;
  message: string;
  level: "info" | "live" | "urgent";
}

export function AnnouncementBanner() {
  const [data, setData] = useState<AnnouncementData | null>(null);
  const [dismissedMsg, setDismissedMsg] = useState<string>("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/tournament-state", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const ann = json?.state?.announcement as AnnouncementData | undefined;
        if (active && ann) setData(ann);
      } catch {
        // silent fallback
      }
    };
    load();
    const timer = window.setInterval(load, 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!data || !data.enabled || !data.message.trim() || data.message === dismissedMsg) {
    return null;
  }

  const styles = {
    info: {
      wrap: "bg-carbon-900 border-arena-orange/40 text-ink-primary",
      icon: Megaphone,
      iconCls: "text-arena-orange",
      tag: "NOTICE",
    },
    live: {
      wrap: "bg-arena-orange text-carbon-950 border-arena-orange",
      icon: Radio,
      iconCls: "text-carbon-950",
      tag: "LIVE",
    },
    urgent: {
      wrap: "bg-[#D92B21] text-white border-[#D92B21]",
      icon: AlertTriangle,
      iconCls: "text-white",
      tag: "URGENT",
    },
  }[data.level];

  const Icon = styles.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 left-0 right-0 z-40 border-b ${styles.wrap}`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-[13px]">
          <Icon className={`h-4 w-4 shrink-0 ${styles.iconCls}`} strokeWidth={2} />
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase opacity-90 shrink-0">
            {styles.tag}
          </span>
          <span className="font-medium truncate sm:whitespace-normal">
            {data.message}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDismissedMsg(data.message)}
          aria-label="Dismiss announcement"
          className="shrink-0 p-1 opacity-75 hover:opacity-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
