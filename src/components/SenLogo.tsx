"use client";

import React from "react";

interface SenLogoProps {
  compact?: boolean;
  className?: string;
}

export function SenLogo({ compact = false, className = "" }: SenLogoProps) {
  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Original geometric SEN Battle Arena blade-shield crest */}
      <svg
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer angular octagon-shield */}
        <path
          d="M8 2H32L38 8V26L20 38L2 26V8L8 2Z"
          fill="#111318"
          stroke="#2E3440"
          strokeWidth="1.5"
        />
        {/* Left tactical bevel accent */}
        <path d="M5 10L10 5H18L11 21L5 17V10Z" fill="#FF5A1F" />
        {/* Right counterweight blade */}
        <path d="M35 10L30 5H22L29 21L35 17V10Z" fill="#F4F5F7" fillOpacity="0.92" />
        {/* Center spine cut */}
        <path d="M20 7L24 22L20 33L16 22L20 7Z" fill="#090A0C" />
        <path d="M20 12L22 22L20 29L18 22L20 12Z" fill="#FF5A1F" />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[22px] font-bold tracking-[0.06em] text-ink-primary uppercase">
            SEN <span className="text-arena-orange">BATTLE</span>
          </span>
          <span className="font-mono text-[9.5px] font-medium tracking-[0.22em] text-ink-secondary uppercase mt-0.5">
            ARENA 2027
          </span>
        </span>
      )}
    </span>
  );
}
