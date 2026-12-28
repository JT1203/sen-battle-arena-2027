# SEN BATTLE ARENA 2027

Official esports tournament website for **SEN BATTLE ARENA 2027** — presented by **Sarvodaya College, Rajkot**.

- **Event Date:** Saturday, 02 January 2027
- **Event Time:** 09:00 AM – 12:00 PM IST
- **Venue:** Sarvodaya Group of College, Gondal Road, Gunatit Nagar, Malaviya Nagar, Rajkot, Gujarat 360004
- **Games:** BGMI & Free Fire
- **Registration:** Individual student registration via approved Google Form (initially set to **Closed**, matching the reference listing deadline of Thu, 24 Dec 2026 · 11:30 AM IST)

## Tech Stack

- Next.js 15 (App Router)
- React 19 & TypeScript
- Tailwind CSS v4
- Framer Motion (with `reducedMotion="user"`)
- Lucide React
- `qrcode.react` (event page QR code)
- Automated scoring & ranking engine (`src/lib/scoring.ts`)

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Typecheck & Production Build

```bash
npm run typecheck
npm run build
npm run start
```

### Regenerate Rulebook PDFs

```bash
node scripts/generate-rulebooks.mjs
```

### Email Ticket Delivery (Temp Mail Default + Live SMTP)

Every successful registration automatically dispatches a formatted HTML confirmation email with an embedded scannable QR code (`cid:sen-ticket-qr`).

- **Default (Zero Config — Temp Mail):** If no SMTP variables are set, `src/lib/mailer.ts` automatically creates a temporary **Ethereal Email** SMTP inbox via `nodemailer.createTestAccount()` and returns a clickable **Open Email Preview** URL directly on the ticket confirmation banner.
- **Production Inbox Delivery (Gmail / Brevo / Resend):** Add these values to `.env.local` to deliver directly into students' real inboxes:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=youremail@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM="SEN BATTLE ARENA 2027" <youremail@gmail.com>
ADMIN_PIN=2027
```

---

## Organiser Update Guide (Central Configuration)

**All event data lives in one file:** [`src/config/event.ts`](src/config/event.ts).

### 1. Open or Close Registration

```ts
registration: {
  status: "open", // "closed" | "open" | "upcoming" | "waitlist"
  googleFormUrl: "https://docs.google.com/forms/d/e/.../viewform",
  deadlineDisplay: "Thu, 31 December 2026 · 05:00 PM IST",
  qrTargetUrl: "https://your-production-domain.com",
}
```

When `status` is `"open"` and `googleFormUrl` is set, the Registration panel, Navbar badge, and Sticky Mobile CTA bar automatically switch to the live Google Form link.

### 2. Update Match Schedule

Edit `EVENT_CONFIG.schedule` in `src/config/event.ts`. Only set `isConfirmed: true` and `status: "confirmed"` once timings are officially approved.

### 3. Publish Live Leaderboard Standings

Add verified squad results under `EVENT_CONFIG.leaderboard.entries.bgmi` or `freefire` and set `lastUpdatedIso`:

```ts
leaderboard: {
  notice: "Official verified standings updated live.",
  lastUpdatedIso: "2027-01-02T14:30:00+05:30",
  entries: {
    bgmi: [
      {
        id: "squad-1",
        squadName: "Team Example",
        tag: "EXM",
        matchesPlayed: 2,
        placements: [1, 4], // auto-calculates placement points!
        eliminations: 14,
        penalties: 0,
      },
    ],
    freefire: [],
  },
}
```

`src/lib/scoring.ts` automatically computes:
- **Placement Points** from each game's `scoring.placementPoints` map (or `placementPointsOverride`)
- **Total Points** = `Placement Points + (Eliminations × eliminationPoint) − Penalties`
- **Rankings & Tie-Breakers** according to each game's official priority list
- **Top 3 Podium Highlight**

### 4. Replace Approved Rulebook PDFs

Replace the files in `public/downloads/`:
- `public/downloads/sen-bgmi-rulebook-2027.pdf`
- `public/downloads/sen-freefire-rulebook-2027.pdf`

### 5. Add Official Contact Details & Social Links

Populate `EVENT_CONFIG.contact` (`email`, `phone`, `whatsappGroupUrl`) and `EVENT_CONFIG.socials` in `src/config/event.ts`. Empty fields are hidden safely rather than showing fake placeholders.

### 6. Set Production Domain for SEO & WhatsApp Previews

Set the environment variable `NEXT_PUBLIC_SITE_URL` (e.g. `https://senarena.in`) or update `EVENT_CONFIG.siteUrl` in `src/config/event.ts`. Next.js automatically generates `/opengraph-image`, `/robots.txt`, `/sitemap.xml`, and `Event` JSON-LD metadata.
