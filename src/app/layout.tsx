import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { EVENT_CONFIG } from "@/config/event";
import "./globals.css";

const barlowCondensed = localFont({
  src: [
    { path: "./fonts/barlow-condensed-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-condensed-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-condensed-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-var.woff2",
  weight: "400 700",
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-var.woff2",
  weight: "400 600",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#090A0C",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(EVENT_CONFIG.siteUrl),
  title: `${EVENT_CONFIG.event.name} | ${EVENT_CONFIG.event.organisation}`,
  description: `${EVENT_CONFIG.brand.tagline} Official student esports tournament at ${EVENT_CONFIG.venue.collegeName}, Rajkot on ${EVENT_CONFIG.event.dateDisplay} (${EVENT_CONFIG.event.timeDisplay}). BGMI & Free Fire.`,
  keywords: [
    "SEN Battle Arena 2027",
    "Sarvodaya College Rajkot",
    "Rajkot esports tournament",
    "BGMI college tournament",
    "Free Fire college tournament",
    "Sarvodaya Group of College",
  ],
  openGraph: {
    title: `${EVENT_CONFIG.event.name} — BGMI & Free Fire`,
    description: `${EVENT_CONFIG.event.dateDisplay} · ${EVENT_CONFIG.event.timeDisplay} · ${EVENT_CONFIG.venue.collegeName}, Rajkot. ${EVENT_CONFIG.brand.tagline}`,
    type: "website",
    locale: "en_IN",
    siteName: EVENT_CONFIG.event.name,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${EVENT_CONFIG.event.name} | ${EVENT_CONFIG.event.organisation}`,
    description: `${EVENT_CONFIG.event.dateDisplay} · ${EVENT_CONFIG.event.timeDisplay} · ${EVENT_CONFIG.venue.collegeName}, Rajkot.`,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: EVENT_CONFIG.event.name,
    description: `${EVENT_CONFIG.brand.tagline} Featuring BGMI and Free Fire at ${EVENT_CONFIG.venue.collegeName}, Rajkot.`,
    startDate: EVENT_CONFIG.event.startIso,
    endDate: EVENT_CONFIG.event.endIso,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: EVENT_CONFIG.venue.collegeName,
      address: {
        "@type": "PostalAddress",
        streetAddress: EVENT_CONFIG.venue.streetAddress,
        addressLocality: "Rajkot",
        addressRegion: "Gujarat",
        postalCode: "360004",
        addressCountry: "IN",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: EVENT_CONFIG.venue.latitude,
        longitude: EVENT_CONFIG.venue.longitude,
      },
    },
    organizer: {
      "@type": "Organization",
      name: EVENT_CONFIG.event.organisation,
    },
  };

  return (
    <html
      lang="en-IN"
      className={`${barlowCondensed.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-carbon-950 text-ink-primary antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-arena-orange focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:text-carbon-950"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
