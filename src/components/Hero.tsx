"use client";

import React from "react";
import { motion } from "framer-motion";
import { Calendar, CalendarPlus, MapPin, ArrowRight, ScrollText, Lock } from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { TrophyIllustration } from "@/components/TrophyIllustration";
import { HeroVideoBg } from "@/components/HeroVideoBg";
import { Countdown } from "@/components/Countdown";
import { downloadEventCalendar } from "@/lib/calendar";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const isRegOpen = EVENT_CONFIG.registration.status === "open";

  return (
    <section
      id="home"
      className="relative min-h-[100svh] pt-16 flex flex-col justify-center overflow-hidden bg-carbon-950"
    >
      {/* Muted looping BGMI battle background video + dark broadcast scrims */}
      <HeroVideoBg />

      {/* Subtle architectural textures (kept light so battle video stays vivid) */}
      <div className="pointer-events-none absolute inset-0 arena-grid-bg opacity-15" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 arena-surface-noise opacity-60" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 pt-10 pb-8 lg:pt-14 lg:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* LEFT: Monumental Championship Typography */}
          <div className="lg:col-span-7 flex flex-col items-start">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="flex items-center gap-3 mb-5"
            >
              <span className="h-[2px] w-8 bg-arena-orange" aria-hidden="true" />
              <span className="font-mono text-[11px] sm:text-xs font-medium tracking-[0.22em] text-ink-secondary uppercase">
                {EVENT_CONFIG.brand.presenter}
              </span>
            </motion.div>

            {/* Primary Championship Wordmark — strongest visual element */}
            <h1 className="font-display font-bold uppercase text-ink-primary leading-[0.86] tracking-[-0.015em] select-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
              <motion.span
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
                className="block text-[clamp(3.6rem,11vw,6.8rem)] text-arena-orange"
              >
                {EVENT_CONFIG.brand.shortMark}
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
                className="block text-[clamp(3.4rem,10.5vw,6.5rem)]"
              >
                {EVENT_CONFIG.brand.seriesTitle}
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24, ease: EASE }}
                className="block text-[clamp(3.2rem,9.5vw,5.8rem)] text-ink-primary/90 tabular"
              >
                {EVENT_CONFIG.brand.year}
              </motion.span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.34, ease: EASE }}
              className="mt-6 border-l-2 border-arena-orange pl-4 font-display text-xl sm:text-2xl font-semibold tracking-[0.06em] uppercase text-ink-primary"
            >
              {EVENT_CONFIG.brand.tagline}
            </motion.p>

            {/* Key Confirmed Event Metadata */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.42, ease: EASE }}
              className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl"
            >
              <div className="flex items-start gap-3 border border-white/10 bg-carbon-900/80 px-4 py-3">
                <Calendar
                  className="h-4 w-4 text-arena-orange shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <div className="font-mono text-[10px] tracking-[0.16em] text-ink-muted uppercase">
                    Date &amp; Time
                  </div>
                  <div className="text-sm font-medium text-ink-primary mt-0.5">
                    {EVENT_CONFIG.event.dateDisplay}
                  </div>
                  <div className="font-mono text-[11px] text-ink-secondary tabular">
                    {EVENT_CONFIG.event.timeDisplay}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 border border-white/10 bg-carbon-900/80 px-4 py-3">
                <MapPin
                  className="h-4 w-4 text-arena-orange shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <div className="font-mono text-[10px] tracking-[0.16em] text-ink-muted uppercase">
                    Venue
                  </div>
                  <div className="text-sm font-medium text-ink-primary mt-0.5">
                    {EVENT_CONFIG.venue.collegeName}
                  </div>
                  <div className="font-mono text-[11px] text-ink-secondary">
                    Gondal Road, Rajkot
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Primary Actions */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5, ease: EASE }}
              className="mt-7 flex flex-wrap items-center gap-3.5"
            >
              <a
                href="#registration"
                className="group inline-flex items-center gap-2.5 bg-arena-orange px-6 py-3.5 font-mono text-xs font-semibold tracking-[0.14em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot cut-btn"
              >
                {isRegOpen ? (
                  <>
                    Register Now
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                    Registration Closed · Details
                  </>
                )}
              </a>

              <a
                href="#games"
                className="inline-flex items-center gap-2 border border-white/20 bg-carbon-900/80 px-6 py-3.5 font-mono text-xs font-medium tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cut-btn"
              >
                <ScrollText className="h-3.5 w-3.5" strokeWidth={1.75} />
                Explore Games
              </a>

              <button
                type="button"
                onClick={downloadEventCalendar}
                className="inline-flex items-center gap-2 border border-white/15 bg-carbon-950/75 px-4 py-3.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-ink-secondary transition-colors hover:border-arena-orange hover:text-ink-primary cut-btn cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                Save Date (.ics)
              </button>
            </motion.div>
          </div>

          {/* RIGHT: Original Championship Trophy Illustration */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2, ease: EASE }}
            className="lg:col-span-5 flex flex-col items-center justify-center relative"
          >
            <div className="w-full max-w-[330px] sm:max-w-[400px] lg:max-w-[470px]">
              <TrophyIllustration />
            </div>

            {/* Subtle technical broadcast plate below trophy */}
            <div className="mt-4 flex items-center gap-4 font-mono text-[10px] tracking-[0.2em] uppercase text-ink-muted">
              <span>BGMI</span>
              <span className="h-1 w-1 bg-arena-orange" aria-hidden="true" />
              <span>FREE FIRE</span>
              <span className="h-1 w-1 bg-arena-orange" aria-hidden="true" />
              <span>RAJKOT</span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Single authoritative real-time IST countdown anchored cleanly across the bottom of the Hero */}
      <div className="relative z-10 w-full mt-auto">
        <Countdown />
      </div>
    </section>
  );
}
