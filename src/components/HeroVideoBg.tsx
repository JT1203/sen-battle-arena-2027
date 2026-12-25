"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RefreshCw } from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";

const VERIFIED_BGMI_CLIPS = [
  { id: "HWIa4ynLjk4", start: 10, label: "Clip 1" },
  { id: "lYeI5dLh-U0", start: 6, label: "Clip 2" },
];

export function HeroVideoBg() {
  const { heroVideo } = EVENT_CONFIG;
  const [allowMotion, setAllowMotion] = useState(true);
  const [paused, setPaused] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [clipIndex, setClipIndex] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canAnimate = !mq.matches;
    setAllowMotion(canAnimate);
    const onChange = (e: MediaQueryListEvent) => setAllowMotion(!e.matches);
    mq.addEventListener("change", onChange);

    // Defer heavy third-party YouTube iframe until after initial paint & idle,
    // and skip auto-loading on Save-Data / 2G connections so the page stays fast.
    const navConn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const isSlowConnection =
      Boolean(navConn?.saveData) ||
      navConn?.effectiveType === "slow-2g" ||
      navConn?.effectiveType === "2g";

    let timerId: number | undefined;
    let idleId: number | undefined;

    const scheduleVideo = () => {
      if (!canAnimate || isSlowConnection) return;
      const ric = (
        window as Window & {
          requestIdleCallback?: (
            cb: () => void,
            opts?: { timeout: number }
          ) => number;
          cancelIdleCallback?: (id: number) => void;
        }
      ).requestIdleCallback;

      if (ric) {
        idleId = ric(() => setVideoReady(true), { timeout: 2200 });
      } else {
        timerId = window.setTimeout(() => setVideoReady(true), 1200);
      }
    };

    if (document.readyState === "complete") {
      scheduleVideo();
    } else {
      window.addEventListener("load", scheduleVideo, { once: true });
    }

    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("load", scheduleVideo);
      if (timerId !== undefined) window.clearTimeout(timerId);
      const cic = (
        window as Window & { cancelIdleCallback?: (id: number) => void }
      ).cancelIdleCallback;
      if (idleId !== undefined && cic) cic(idleId);
    };
  }, []);

  if (!heroVideo.enabled) return null;

  const hasLocal = Boolean(heroVideo.localSrc);
  const activeClip = VERIFIED_BGMI_CLIPS[clipIndex] ?? {
    id: heroVideo.youtubeId,
    start: heroVideo.startSeconds,
    label: "Clip 1",
  };
  const ytId = activeClip.id || heroVideo.youtubeId;
  const showActiveVideo =
    allowMotion && !paused && videoReady && (hasLocal || Boolean(ytId));

  const ytSrc = ytId
    ? `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&mute=1&loop=1&playlist=${encodeURIComponent(ytId)}&controls=0&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&disablekb=1&fs=0&start=${activeClip.start}`
    : "";

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden bg-carbon-950"
        aria-hidden="true"
      >
        {/* Instant optimized WebP poster shown immediately for fast LCP */}
        <img
          src={heroVideo.posterSrc}
          alt=""
          fetchPriority="high"
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
            showActiveVideo ? "opacity-35" : "opacity-65"
          }`}
        />

        {/* Local MP4/WebM video (takes priority if configured) */}
        {showActiveVideo && hasLocal && (
          <video
            key={heroVideo.localSrc}
            src={heroVideo.localSrc}
            poster={heroVideo.posterSrc}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-90"
          />
        )}

        {/* Crisp, bright muted looping YouTube BGMI battle footage */}
        {showActiveVideo && !hasLocal && ytId && (
          <iframe
            key={ytId}
            src={ytSrc}
            title="BGMI battle gameplay background"
            loading="lazy"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            tabIndex={-1}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 opacity-95"
            style={{
              width: "max(100vw, 177.78vh)",
              height: "max(56.25vw, 100vh)",
              minWidth: "110%",
              minHeight: "110%",
              filter: "contrast(1.06) brightness(0.92) saturate(1.05)",
            }}
          />
        )}

        {/* Balanced left-side readability scrim — keeps right & center battle action vivid */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(9,10,12,0.76) 0%, rgba(9,10,12,0.48) 42%, rgba(9,10,12,0.18) 72%, rgba(9,10,12,0.22) 100%)",
          }}
        />
        {/* Soft top & bottom edge vignette so nav and countdown stay crisp */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(9,10,12,0.55) 0%, rgba(9,10,12,0.02) 28%, rgba(9,10,12,0.06) 68%, rgba(9,10,12,0.74) 100%)",
          }}
        />
      </div>

      {/* Compact top-right video controls */}
      {allowMotion && (hasLocal || ytId) && (
        <div className="absolute top-20 right-4 sm:right-6 lg:right-8 z-20 flex items-center gap-2">
          {!hasLocal && !paused && (
            <button
              type="button"
              onClick={() =>
                setClipIndex((i) => (i + 1) % VERIFIED_BGMI_CLIPS.length)
              }
              aria-label="Switch BGMI battle clip"
              className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950/70 backdrop-blur-sm px-2.5 py-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cursor-pointer"
            >
              <RefreshCw className="h-3 w-3 text-arena-orange" strokeWidth={2} />
              <span>{activeClip.label}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setVideoReady(true);
              setPaused((p) => !p);
            }}
            aria-label={paused ? "Play background battle video" : "Pause background battle video"}
            title={heroVideo.creditLabel}
            className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950/70 backdrop-blur-sm px-2.5 py-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cursor-pointer"
          >
            {paused ? (
              <>
                <Play className="h-3 w-3 text-arena-orange" strokeWidth={2} />
                <span>Play BG</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 text-arena-orange" strokeWidth={2} />
                <span>Pause BG</span>
              </>
            )}
          </button>
        </div>
      )}
    </>
  );
}
