"use client";

import React, { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { EVENT_CONFIG } from "@/config/event";
import { SenLogo } from "@/components/SenLogo";
import { getEffectiveRegistrationStatus } from "@/lib/registration-window";

const NAV_ITEMS = [
  { label: "Home", href: "#home" },
  { label: "Games", href: "#games" },
  { label: "Schedule", href: "#schedule" },
  { label: "Rules", href: "#rules" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Venue", href: "#venue" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState("home");

  const [regStatus, setRegStatus] = useState(() => getEffectiveRegistrationStatus());

  useEffect(() => {
    const sync = () => setRegStatus(getEffectiveRegistrationStatus());
    sync();
    const timer = window.setInterval(sync, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sectionIds = NAV_ITEMS.map((i) => i.href.slice(1));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-35% 0px -50% 0px", threshold: [0.1, 0.3, 0.6] }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const badgeConfig = {
    open: {
      text: "Reg Open",
      dotClass: "bg-emerald-400",
      wrapClass: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
    },
    closed: {
      text: "Reg Closed",
      dotClass: "bg-ink-muted",
      wrapClass: "border-white/15 bg-white/[0.04] text-ink-secondary",
    },
    upcoming: {
      text: "Reg Soon",
      dotClass: "bg-arena-orange",
      wrapClass: "border-arena-orange/35 bg-arena-orange/10 text-arena-orange",
    },
    waitlist: {
      text: "Waitlist",
      dotClass: "bg-amber-400",
      wrapClass: "border-amber-400/35 bg-amber-400/10 text-amber-300",
    },
  }[regStatus];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 border-b ${
        scrolled || mobileOpen
          ? "bg-carbon-950/95 border-white/10 backdrop-blur-md"
          : "bg-carbon-950/75 border-white/[0.06] backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          href="#home"
          className="inline-flex items-center focus-visible:outline-arena-orange"
          aria-label="SEN Battle Arena 2027 Home"
        >
          <SenLogo />
        </a>

        {/* Desktop nav */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.href.slice(1);
            return (
              <a
                key={item.href}
                href={item.href}
                className={`relative px-3.5 py-2 text-[13px] font-medium tracking-[0.04em] transition-colors ${
                  isActive
                    ? "text-ink-primary"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-bar"
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute bottom-0 left-3.5 right-3.5 h-[2px] bg-arena-orange"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Right status badge + mobile menu button */}
        <div className="flex items-center gap-3">
          <a
            href="#registration"
            className={`hidden sm:inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase transition-colors hover:border-arena-orange/60 cut-btn-sm ${badgeConfig.wrapClass}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${badgeConfig.dotClass}`}
              aria-hidden="true"
            />
            {badgeConfig.text}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center border border-white/12 bg-carbon-900 text-ink-primary transition-colors hover:border-arena-orange"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Accessible mobile menu drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden border-t border-white/10 bg-carbon-950 px-4 py-4"
          >
            <ul className="flex flex-col divide-y divide-white/[0.06]">
              {NAV_ITEMS.map((item) => {
                const isActive = activeId === item.href.slice(1);
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between py-3.5 text-sm font-medium transition-colors ${
                        isActive ? "text-arena-orange" : "text-ink-primary"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {isActive ? "ACTIVE" : "→"}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>

            <a
              href="#registration"
              onClick={() => setMobileOpen(false)}
              className="mt-4 flex w-full items-center justify-center gap-2 bg-arena-orange px-4 py-3 font-mono text-xs font-semibold tracking-[0.14em] uppercase text-carbon-950 cut-btn"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-carbon-950" aria-hidden="true" />
              Registration Status: {badgeConfig.text}
            </a>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
