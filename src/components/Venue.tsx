import React from "react";
import {
  MapPin,
  Navigation,
  Clock,
  Mail,
  Phone,
  Building2,
  ExternalLink,
} from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { SectionHeader } from "@/components/SectionHeader";

export function Venue() {
  const { venue, event, contact } = EVENT_CONFIG;
  const hasContactDetails = Boolean(contact.email || contact.phone || contact.whatsappGroupUrl);

  return (
    <section
      id="venue"
      className="relative bg-carbon-900 py-20 lg:py-28 border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          index="06"
          eyebrow="Arena Location"
          title="Event Venue"
          description="Join us on-campus at Sarvodaya Group of College, Rajkot for the full tournament day."
          rightSlot={
            <a
              href={venue.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-arena-orange px-5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot cut-btn-sm"
            >
              <Navigation className="h-4 w-4" strokeWidth={2} />
              Get Directions
            </a>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Embedded Google Map */}
          <div className="lg:col-span-7 border border-white/12 bg-carbon-950 overflow-hidden min-h-[360px] sm:min-h-[420px] flex flex-col cut-tr">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 bg-carbon-950">
              <span className="inline-flex items-center gap-2 font-mono text-[10.5px] tracking-[0.14em] uppercase text-ink-secondary">
                <MapPin className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                Google Maps · {venue.latitude.toFixed(4)}° N, {venue.longitude.toFixed(4)}° E
              </span>
              <a
                href={venue.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] uppercase text-arena-orange hover:underline"
              >
                Open Map
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
              </a>
            </div>
            <div className="relative flex-1 min-h-[340px] bg-carbon-900">
              <iframe
                title={`Map showing ${venue.collegeName}, Rajkot`}
                src={venue.googleMapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 h-full w-full border-0 grayscale contrast-125 brightness-90"
                allowFullScreen
              />
            </div>
          </div>

          {/* Venue Details & Approved Organiser Contact */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="border border-white/12 bg-carbon-950 p-6 sm:p-7 flex-1 flex flex-col justify-between">
              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.16em] uppercase text-arena-orange mb-2">
                    <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Host Campus
                  </div>
                  <h3 className="font-display text-3xl font-bold uppercase text-ink-primary">
                    {venue.collegeName}
                  </h3>
                  <address className="not-italic mt-2 text-sm leading-relaxed text-ink-secondary">
                    {venue.streetAddress}
                    <br />
                    {venue.cityStatePin}
                  </address>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted mb-1.5">
                    <Clock className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                    Event Timing
                  </div>
                  <div className="text-sm font-medium text-ink-primary">
                    {event.dayDisplay}, {event.dateDisplay}
                  </div>
                  <div className="font-mono text-xs text-ink-secondary tabular mt-0.5">
                    {event.timeDisplay}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    {venue.reportingInstructions}
                  </p>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <div className="font-mono text-[10.5px] tracking-[0.16em] uppercase text-ink-muted mb-2">
                    Approved Organiser Contact
                  </div>
                  <div className="text-sm font-medium text-ink-primary">
                    {contact.organiserName}
                  </div>
                  <div className="text-xs text-ink-secondary">{contact.role}</div>

                  {hasContactDetails ? (
                    <div className="mt-3 space-y-2">
                      {contact.email && (
                        <a
                          href={`mailto:${contact.email}`}
                          className="flex items-center gap-2 font-mono text-xs text-ink-secondary hover:text-arena-orange transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                          {contact.email}
                        </a>
                      )}
                      {contact.phone && (
                        <a
                          href={`tel:${contact.phone}`}
                          className="flex items-center gap-2 font-mono text-xs text-ink-secondary hover:text-arena-orange transition-colors"
                        >
                          <Phone className="h-3.5 w-3.5 text-arena-orange" strokeWidth={1.75} />
                          {contact.phone}
                        </a>
                      )}
                      {contact.whatsappGroupUrl && (
                        <a
                          href={contact.whatsappGroupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400 hover:underline"
                        >
                          Official WhatsApp Channel
                          <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2.5 border border-white/10 bg-carbon-900/70 p-3 text-xs leading-relaxed text-ink-muted">
                      Direct phone and email contact details will appear here once approved for public listing by Sarvodaya College.
                    </p>
                  )}
                </div>
              </div>

              <a
                href={venue.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 border border-white/20 bg-carbon-900 px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-ink-primary transition-colors hover:border-arena-orange hover:text-arena-orange cut-btn-sm"
              >
                <Navigation className="h-3.5 w-3.5" strokeWidth={1.75} />
                Open in Google Maps
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
