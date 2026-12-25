import React from "react";

interface TrophyIllustrationProps {
  className?: string;
}

/**
 * Displays the official uploaded SEN Battle Arena championship trophy emblem
 * with restrained stage lighting and grounded depth.
 */
export function TrophyIllustration({ className = "" }: TrophyIllustrationProps) {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
    >
      {/* Subtle architectural stage halo behind the gold/chrome emblem */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 sm:-inset-12 animate-arena-beam"
        style={{
          background:
            "radial-gradient(ellipse 56% 52% at 50% 44%, rgba(255, 196, 61, 0.16) 0%, rgba(255, 90, 31, 0.09) 38%, rgba(9, 10, 12, 0) 72%)",
        }}
      />

      {/* Crisp geometric targeting ring behind trophy */}
      <svg
        viewBox="0 0 520 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle
          cx="260"
          cy="250"
          r="215"
          stroke="#F4F5F7"
          strokeOpacity="0.06"
          strokeWidth="1"
        />
        <circle
          cx="260"
          cy="250"
          r="242"
          stroke="#FF5A1F"
          strokeOpacity="0.16"
          strokeWidth="1"
          strokeDasharray="6 10"
        />
        <path
          d="M12 250H34M486 250H508M260 4V26M260 474V496"
          stroke="#FF5A1F"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
      </svg>

      {/* Official transparent trophy artwork */}
      <div className="relative z-10 w-full p-2 sm:p-4">
        <img
          src="/images/sen-trophy.png"
          alt="SEN Battle Arena — Sarvodaya College Esports Championship Trophy"
          width={1254}
          height={1254}
          fetchPriority="high"
          decoding="async"
          className="w-full h-auto object-contain drop-shadow-[0_26px_44px_rgba(0,0,0,0.88)]"
        />
        {/* Grounded pedestal reflection line */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-px w-3/4 bg-gradient-to-r from-transparent via-arena-orange/50 to-transparent"
        />
      </div>
    </div>
  );
}
