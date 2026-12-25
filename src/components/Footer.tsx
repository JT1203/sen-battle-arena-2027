import React from "react";
import { ArrowUpRight, Calendar, MapPin } from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { SenLogo } from "@/components/SenLogo";

const FOOTER_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Games", href: "#games" },
  { label: "Registration", href: "#registration" },
  { label: "Schedule", href: "#schedule" },
  { label: "Rules", href: "#rules" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Venue", href: "#venue" },
  { label: "FAQ", href: "#faq" },
];

export function Footer() {
  const { event, brand, venue, socials } = EVENT_CONFIG;

  return (
    <footer className="bg-carbon-950 pb-24 lg:pb-10 pt-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 border-b border-white/10 pb-12">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <a href="#home" aria-label="SEN Battle Arena 2027 Home">
              <SenLogo />
            </a>
            <p className="text-sm leading-relaxed text-ink-secondary max-w-sm">
              {brand.presenter} — {event.name}. {brand.tagline}
            </p>
            <div className="space-y-2 pt-1 font-mono text-xs text-ink-secondary">
              <div className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-arena-orange shrink-0" strokeWidth={1.75} />
                <span>
                  {event.dateDisplay} · {event.timeDisplay}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 text-arena-orange shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{venue.collegeName}, Rajkot, Gujarat</span>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-[10.5px] tracking-[0.18em] uppercase text-ink-muted mb-4">
              Tournament Navigation
            </h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-ink-secondary transition-colors hover:text-arena-orange"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Approved Socials & Reference */}
          <div className="md:col-span-3">
            <h3 className="font-mono text-[10.5px] tracking-[0.18em] uppercase text-ink-muted mb-4">
              Official Links
            </h3>
            {socials.length > 0 ? (
              <ul className="space-y-2.5">
                {socials.map((social) => (
                  <li key={social.href}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-ink-secondary transition-colors hover:text-arena-orange"
                    >
                      <span>{social.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-relaxed text-ink-muted">
                Approved social handles will be listed here once published by the organising committee.
              </p>
            )}

            <div className="mt-5 pt-4 border-t border-white/[0.08] space-y-2">
              <a
                href="/registrations"
                className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-arena-orange hover:underline"
              >
                All Registrations Console
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
              <a
                href={brand.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-secondary hover:text-arena-orange transition-colors"
              >
                Reference Event Page
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono text-[11px] text-ink-muted">
          <div>
            © {brand.year} {event.name} · {event.organisation}
          </div>
          <div className="text-[10.5px]">
            BGMI and Free Fire are trademarks of their respective owners. Event portal operated for student tournament information.
          </div>
        </div>
      </div>
    </footer>
  );
}
