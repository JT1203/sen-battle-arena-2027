export type GameId = "bgmi" | "freefire";

export type RegistrationStatus = "closed" | "open" | "upcoming" | "waitlist";

export type EventLifecycleStatus = "upcoming" | "live" | "completed";

export type MatchStage = "Reporting" | "Qualifiers" | "Semi-Finals" | "Finals" | "Closing";

export type MatchStatus = "confirmed" | "tba" | "live" | "completed";

export interface ScoringRules {
  eliminationPoint: number;
  placementPoints: Record<number, number>;
  tieBreakers: string[];
  note: string;
}

export interface RuleSection {
  id: string;
  title: string;
  items: string[];
}

export interface SquadFieldDetail {
  label: string;
  detail: string;
  required: boolean;
}

export interface SquadDetailsConfig {
  rosterSize: string;
  formatLabel: string;
  substituteRule: string;
  note: string;
  fields: SquadFieldDetail[];
}

export interface GameConfig {
  id: GameId;
  shortName: string;
  fullName: string;
  publisherNote: string;
  tagline: string;
  accentHex: string;
  accentSoftHex: string;
  modeLabel: string;
  platform: string;
  overview: string;
  highlights: { label: string; value: string }[];
  squadDetails?: SquadDetailsConfig;
  scoring: ScoringRules;
  rules: RuleSection[];
  pdfPath: string;
  pdfFileName: string;
  pdfStatus: string;
}

export interface ScheduleItem {
  id: string;
  game: GameId | "all";
  stage: MatchStage;
  title: string;
  timeRange: string;
  status: MatchStatus;
  reportingNote: string;
  isConfirmed: boolean;
}

export interface LeaderboardEntryInput {
  id: string;
  squadName: string;
  tag?: string;
  matchesPlayed: number;
  /** Array of finishing positions across matches (1 = winner), used to compute placement points automatically */
  placements: number[];
  /** Override placement points directly if organiser prefers manual entry */
  placementPointsOverride?: number;
  eliminations: number;
  /** Positive integer deducted from total points */
  penalties: number;
  /** Optional tie-breaker helper: highest single-match eliminations */
  highestSingleMatchElims?: number;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: "Registration" | "Event Day" | "Rules" | "Devices";
}

export interface SocialLink {
  label: string;
  href: string;
  handle: string;
}

export interface ContactInfo {
  organiserName: string;
  role: string;
  email: string;
  phone: string;
  whatsappGroupUrl: string;
}

export interface HeroVideoConfig {
  enabled: boolean;
  /** Optional local MP4/WebM path inside /public (takes priority over YouTube if set) */
  localSrc: string;
  /** Embeddable YouTube video ID for muted looping background footage */
  youtubeId: string;
  /** Start timestamp (seconds) to jump straight into battle footage */
  startSeconds: number;
  /** Fallback poster shown while buffering or with reduced motion */
  posterSrc: string;
  /** Attribution note for the creator clip */
  creditLabel: string;
}

export interface EventConfig {
  brand: {
    shortMark: string;
    seriesTitle: string;
    presenter: string;
    year: string;
    tagline: string;
    referenceUrl: string;
  };
  heroVideo: HeroVideoConfig;
  siteUrl: string;
  event: {
    name: string;
    organisation: string;
    venueName: string;
    dateDisplay: string;
    dayDisplay: string;
    timeDisplay: string;
    timezoneLabel: string;
    /** ISO 8601 strings in IST (+05:30) */
    startIso: string;
    endIso: string;
    formatLabel: string;
    entryFeeLabel: string;
    gamesSummary: string;
  };
  registration: {
    /**
     * ORGANISER SWITCH:
     * Change to "open" when the approved Google Form is live.
     * Allowed values: "closed" | "open" | "upcoming" | "waitlist"
     */
    status: RegistrationStatus;
    mode: string;
    /** ISO 8601 timestamp in IST (+05:30) matching reference event close time */
    deadlineIso: string;
    deadlineDisplay: string;
    /** Paste the approved Google Form URL here when ready */
    googleFormUrl: string;
    closedMessage: string;
    openMessage: string;
    upcomingMessage: string;
    waitlistMessage: string;
    instructions: string[];
    /** Public URL encoded inside the event QR code (falls back to current browser URL if blank) */
    qrTargetUrl: string;
  };
  venue: {
    collegeName: string;
    campusLine: string;
    streetAddress: string;
    cityStatePin: string;
    fullAddress: string;
    latitude: number;
    longitude: number;
    googleMapsEmbedUrl: string;
    directionsUrl: string;
    parkingNote: string;
    reportingInstructions: string;
  };
  contact: ContactInfo;
  socials: SocialLink[];
  games: Record<GameId, GameConfig>;
  schedule: ScheduleItem[];
  scheduleNotice: string;
  /**
   * LEADERBOARD DATA:
   * Leave arrays empty until official verified match results are ready.
   * Rankings and total points are calculated automatically from scoring rules.
   */
  leaderboard: {
    notice: string;
    lastUpdatedIso: string | null;
    entries: Record<GameId, LeaderboardEntryInput[]>;
  };
  /**
   * PRIZES & RECOGNITION:
   * Keep amounts honest / configurable until officially approved by Sarvodaya College.
   */
  prizes: {
    notice: string;
    items: {
      rank: string;
      title: string;
      reward: string;
      highlight?: boolean;
    }[];
  };
  faqs: FaqItem[];
}

export const EVENT_CONFIG: EventConfig = {
  brand: {
    shortMark: "SEN",
    seriesTitle: "BATTLE ARENA",
    presenter: "Sarvodaya College Presents",
    year: "2027",
    tagline: "Two Games. One Arena. Who Will Rise?",
    referenceUrl: "https://sceene.in/svd-online-gaming-event-2027",
  },
  heroVideo: {
    enabled: true,
    // Drop a local MP4 at public/videos/hero-battle.mp4 and set "/videos/hero-battle.mp4" to use it offline
    localSrc: "",
    // Free-to-use 4K 60fps slow-motion BGMI clip (alternate verified ID: "lYeI5dLh-U0")
    youtubeId: "HWIa4ynLjk4",
    startSeconds: 8,
    posterSrc: "/images/bgmi-panel.jpg",
    creditLabel: "Gameplay clip: Sajid Gaming (Free-to-use BGMI footage)",
  },
  // Update to your deployed production domain for canonical URLs & WhatsApp previews
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://sen-battle-arena-2027.example",
  event: {
    name: "SEN BATTLE ARENA 2027",
    organisation: "Sarvodaya College, Rajkot",
    venueName: "Sarvodaya Group of College, Rajkot",
    dateDisplay: "02 January 2027",
    dayDisplay: "Saturday",
    timeDisplay: "09:00 AM – 05:00 PM IST",
    timezoneLabel: "IST (UTC+05:30)",
    startIso: "2027-01-02T09:00:00+05:30",
    endIso: "2027-01-02T17:00:00+05:30",
    formatLabel: "On-Campus Offline LAN / Mobile Arena",
    entryFeeLabel: "Individual Student Entry",
    gamesSummary: "BGMI & Free Fire",
  },
  registration: {
    // Registration is OPEN — paste your approved Google Form URL below to activate the live external button
    status: "open",
    mode: "Individual Entry (BGMI) · Squad Details Required (Free Fire)",
    deadlineIso: "2027-01-01T23:59:00+05:30",
    deadlineDisplay: "Open Now · Closing time to be announced by organisers",
    // Organisers: paste your approved Google Form URL here
    googleFormUrl: "",
    closedMessage:
      "Registration is currently closed. No new entries are being accepted unless organisers reopen the approved form.",
    openMessage:
      "Registration is now open directly on this portal. Submit your entry for BGMI (Individual) or Free Fire (4-Player Squad) to receive an instant scannable QR entry pass.",
    upcomingMessage:
      "Registration has not opened yet. Check back here for the official Google Form link and verified entry instructions.",
    waitlistMessage:
      "Primary slots are currently full. Approved students may join the organiser-managed waitlist form if enabled.",
    instructions: [
      "BGMI registration accepts individual student entries through the approved Google Form.",
      "Free Fire participants must keep complete 4-player squad roster details (Names, IGNs & UIDs) ready before submitting.",
      "Only entries confirmed directly by the Sarvodaya College organising committee are valid.",
      "Carry your college ID card on 02 January 2027 for on-campus check-in and verification.",
    ],
    qrTargetUrl: "",
  },
  venue: {
    collegeName: "Sarvodaya Group of College",
    campusLine: "Sarvodaya College, Rajkot",
    streetAddress: "Gondal Road, Gunatit Nagar, Malaviya Nagar",
    cityStatePin: "Rajkot, Gujarat 360004, India",
    fullAddress:
      "Sarvodaya Group of College, Gondal Road, Gunatit Nagar, Malaviya Nagar, Rajkot, Gujarat, India",
    latitude: 22.267207,
    longitude: 70.797916,
    googleMapsEmbedUrl:
      "https://maps.google.com/maps?q=22.267207,70.797916&z=16&output=embed",
    directionsUrl:
      "https://www.google.com/maps/search/?api=1&query=22.267207,70.797916",
    parkingNote: "Campus entry and parking directions will be guided by event volunteers at the main gate.",
    reportingInstructions:
      "Check-in opens at 09:00 AM IST on Saturday, 02 January 2027. Bring your college ID card and your charged competition device.",
  },
  contact: {
    // Organisers: fill in verified details once approved for public display
    organiserName: "SEN Tournament Organising Committee",
    role: "Sarvodaya College, Rajkot",
    email: "",
    phone: "",
    whatsappGroupUrl: "",
  },
  socials: [
    // Add approved public social URLs here when available
    // { label: "Instagram", href: "https://instagram.com/...", handle: "@..." },
  ],
  games: {
    bgmi: {
      id: "bgmi",
      shortName: "BGMI",
      fullName: "Battlegrounds Mobile India",
      publisherNote: "Mobile Battle Royale Championship",
      tagline: "Measured rotations. Sharp gunplay. Survival under pressure.",
      accentHex: "#FF5A1F",
      accentSoftHex: "#FF8447",
      modeLabel: "Classic Tactical Format",
      platform: "Smartphones Only (No Emulators)",
      overview:
        "Tactical battle royale competition built around positioning, zone control, discipline, and verified fair play on mobile hardware.",
      highlights: [
        { label: "Entry Type", value: "Individual Student" },
        { label: "Platform", value: "Mobile (Touch Only)" },
        { label: "Event Window", value: "09:00 AM – 05:00 PM IST" },
        { label: "Scoring", value: "Placement + Eliminations" },
      ],
      scoring: {
        eliminationPoint: 1,
        placementPoints: {
          1: 10,
          2: 6,
          3: 5,
          4: 4,
          5: 3,
          6: 2,
          7: 1,
          8: 1,
        },
        tieBreakers: [
          "Higher total placement points across played matches",
          "Higher number of match victories (1st place finishes)",
          "Higher total elimination points across played matches",
          "Best finishing position in the most recent match",
        ],
        note: "Draft standard esports point structure shown for transparency. Confirm final approved values in the official college rulebook PDF before match day.",
      },
      rules: [
        {
          id: "eligibility",
          title: "Eligibility",
          items: [
            "Open strictly to eligible students registered individually through the approved Sarvodaya College registration process.",
            "Players must carry a valid college photo ID card on tournament day for identity verification.",
            "Account sharing or playing on behalf of another registered student is strictly prohibited.",
            "Organisers reserve the right to verify student status and in-game UID before granting lobby access.",
          ],
        },
        {
          id: "format",
          title: "Game Format",
          items: [
            "Official competition runs on-campus on 02 January 2027 between 09:00 AM and 05:00 PM IST.",
            "Players register individually; final lobby allocation, squad assignments (if applicable), and map pool are released by organisers prior to match start.",
            "Players must join the assigned custom room before the announced lock time. Late arrivals may forfeit the match.",
            "Screenshots of match results must be preserved until officials record and verify scores.",
          ],
        },
        {
          id: "devices",
          title: "Device Restrictions",
          items: [
            "Smartphones only. Emulators, tablets, iPads, external controllers, triggers, and keyboard/mouse adapters are prohibited unless expressly approved in writing.",
            "Participants are responsible for their own device battery, charger, power bank, and earphones.",
            "All game resource packs and updates must be downloaded prior to arrival at the venue.",
            "Network switching guidelines (Wi-Fi or personal mobile data) will be confirmed by referees at check-in.",
          ],
        },
        {
          id: "fairplay",
          title: "Fair Play",
          items: [
            "Maintain respectful conduct toward opponents, teammates, volunteers, and tournament officials at all times.",
            "Voice chat and in-game text must remain free of abusive, discriminatory, or unsportsmanlike language.",
            "Intentional teaming across opposing squads, stream sniping, or collusion is strictly prohibited.",
            "Referee decisions regarding disputes, restarts, and technical pauses are final.",
          ],
        },
        {
          id: "anticheat",
          title: "Anti-Cheating Rules",
          items: [
            "Zero tolerance for hacks, scripts, modified APKs, config file alterations, aim assists, GFX tools altering gameplay, or third-party overlays.",
            "Officials may request a live screen inspection or recent apps check at any point during the event.",
            "Exploiting known map bugs, under-map glitches, or unintended mechanics is treated as cheating.",
          ],
        },
        {
          id: "disqualification",
          title: "Disqualification Conditions",
          items: [
            "Confirmed use of unauthorized software, hardware, or emulators results in immediate disqualification.",
            "Providing false registration details, impersonating another student, or sharing custom room credentials externally leads to removal.",
            "Repeated failure to follow referee instructions, disruptive conduct, or missing check-in deadlines may incur penalties or disqualification.",
          ],
        },
      ],
      pdfPath: "/downloads/sen-bgmi-rulebook-2027.pdf",
      pdfFileName: "SEN-Battle-Arena-2027-BGMI-Rulebook.pdf",
      pdfStatus: "Reference Rulebook PDF · Confirm final circular on event day",
    },
    freefire: {
      id: "freefire",
      shortName: "FREE FIRE",
      fullName: "Free Fire",
      publisherNote: "Fast-Paced Mobile Battle Royale",
      tagline: "High tempo. Split-second utility. Relentless late circles.",
      accentHex: "#E03124",
      accentSoftHex: "#FF5A1F",
      modeLabel: "4-Player Squad Battle Royale",
      platform: "Smartphones Only (No Emulators)",
      overview:
        "Fast-paced 4-player squad battle royale showdown rewarding coordinated timing, utility execution, clean rotations, and clutch finishes.",
      highlights: [
        { label: "Squad Format", value: "4-Player Squad (IGL + 3)" },
        { label: "Platform", value: "Mobile (Touch Only)" },
        { label: "Event Window", value: "09:00 AM – 05:00 PM IST" },
        { label: "Scoring", value: "Placement + Eliminations" },
      ],
      squadDetails: {
        rosterSize: "4 Active Players (Captain/IGL + 3)",
        formatLabel: "Squad Battle Royale",
        substituteRule: "Up to 1 substitute allowed only if approved by organisers before check-in.",
        note: "Prepare every squad member's exact in-game name (IGN) and numeric Free Fire UID before submitting the Google Form.",
        fields: [
          {
            label: "Squad Name & Tag",
            detail: "Unique team name (and optional 3–4 letter tag) shown on the live leaderboard",
            required: true,
          },
          {
            label: "Captain / IGL Details",
            detail: "Full name, college ID/roll number, and active WhatsApp number for room alerts",
            required: true,
          },
          {
            label: "Player 1–4 Roster",
            detail: "Full name, exact in-game name (IGN), and verified Free Fire numeric UID for all 4 players",
            required: true,
          },
          {
            label: "Substitute Player",
            detail: "Optional 5th registered player name, IGN & UID (subject to organiser confirmation)",
            required: false,
          },
        ],
      },
      scoring: {
        eliminationPoint: 1,
        placementPoints: {
          1: 12,
          2: 9,
          3: 8,
          4: 7,
          5: 6,
          6: 5,
          7: 4,
          8: 3,
          9: 2,
          10: 1,
        },
        tieBreakers: [
          "Higher number of Booyahs (1st place finishes)",
          "Higher total elimination points across played matches",
          "Higher total placement points across played matches",
          "Best finishing position in the final completed match",
        ],
        note: "Draft standard esports point structure shown for transparency. Confirm final approved values in the official college rulebook PDF before match day.",
      },
      rules: [
        {
          id: "eligibility",
          title: "Eligibility & Squad Roster",
          items: [
            "Each Free Fire squad consists of 4 active players (1 Captain/IGL + 3 players), with an optional 1 substitute if permitted by organisers.",
            "Every squad member must be an eligible student and carry a valid college photo ID card on 02 January 2027.",
            "Submit complete squad details (Squad Name, Captain contact, and each player's full name, IGN, and numeric UID) through the approved Google Form.",
            "Each player may belong to only one Free Fire squad; smurfing, account lending, or unapproved roster swaps are strictly prohibited.",
          ],
        },
        {
          id: "format",
          title: "Game Format",
          items: [
            "All confirmed Squad Battle Royale matches take place on-campus on 02 January 2027 within the 09:00 AM – 05:00 PM IST window.",
            "The squad captain receives confirmed lobby IDs, password credentials, and briefing updates prior to kickoff.",
            "All 4 squad members must report together inside the designated arena zone and keep match result screenshots until verified.",
            "Specific round counts, map rotation, and character/gun-skin attribute settings will be confirmed in the official briefing.",
          ],
        },
        {
          id: "devices",
          title: "Device Restrictions",
          items: [
            "Handset touch controls only. PC emulators, tablets, external triggers, macros, and clip-on controllers are banned.",
            "Players should bring fully charged phones, personal charging adapters/power banks, and wired earphones if required.",
            "Ensure the latest official game client version is installed and updated prior to reporting.",
            "Device screen brightness, battery saver, and Do Not Disturb settings are recommended for stable play.",
          ],
        },
        {
          id: "fairplay",
          title: "Fair Play",
          items: [
            "Respect referees, opposing players, and venue property throughout the tournament.",
            "Harassment, taunting, hate speech, or deliberate match disruption will result in immediate penalty review.",
            "Cross-team teaming, intentionally feeding eliminations, or external coaching during live rounds is disallowed.",
            "All protests must be raised immediately after the match before the next lobby starts.",
          ],
        },
        {
          id: "anticheat",
          title: "Anti-Cheating Rules",
          items: [
            "No auto-headshot scripts, panel tools, macro apps, DPI exploit tools, modified OBB/data files, or third-party injectors.",
            "Referees reserve the right to conduct on-spot device inspections and verify installed applications.",
            "Intentional abuse of game glitches, invisible obstacles, or roof exploits carries severe penalties.",
          ],
        },
        {
          id: "disqualification",
          title: "Disqualification Conditions",
          items: [
            "Use of prohibited apps, modified clients, emulators, or hardware assists triggers immediate disqualification.",
            "Sharing custom room ID/password with unauthorized outsiders leads to instant forfeiture.",
            "False student identity, unsportsmanlike conduct, or refusal to comply with referee checks results in disqualification.",
          ],
        },
      ],
      pdfPath: "/downloads/sen-freefire-rulebook-2027.pdf",
      pdfFileName: "SEN-Battle-Arena-2027-Free-Fire-Rulebook.pdf",
      pdfStatus: "Reference Rulebook PDF · Confirm final circular on event day",
    },
  },
  schedule: [
    {
      id: "confirmed-day-window",
      game: "all",
      stage: "Reporting",
      title: "Confirmed On-Campus Event Window",
      timeRange: "09:00 AM – 05:00 PM IST",
      status: "confirmed",
      reportingNote:
        "Saturday, 02 January 2027 at Sarvodaya Group of College, Rajkot. Carry your college ID card and competition phone.",
      isConfirmed: true,
    },
    {
      id: "bgmi-qualifiers",
      game: "bgmi",
      stage: "Qualifiers",
      title: "BGMI Qualifiers",
      timeRange: "TBA (Within 09:00 AM – 05:00 PM IST)",
      status: "tba",
      reportingNote: "Lobby numbers, group assignments, and exact start times will be published once confirmed by organisers.",
      isConfirmed: false,
    },
    {
      id: "freefire-qualifiers",
      game: "freefire",
      stage: "Qualifiers",
      title: "Free Fire Qualifiers",
      timeRange: "TBA (Within 09:00 AM – 05:00 PM IST)",
      status: "tba",
      reportingNote: "Exact match start times and custom room call-in windows will be shared at official reporting.",
      isConfirmed: false,
    },
    {
      id: "bgmi-finals",
      game: "bgmi",
      stage: "Finals",
      title: "BGMI Championship Finals",
      timeRange: "TBA (Within 09:00 AM – 05:00 PM IST)",
      status: "tba",
      reportingNote: "Advancing contenders and map rotation will be posted on the live arena board.",
      isConfirmed: false,
    },
    {
      id: "freefire-finals",
      game: "freefire",
      stage: "Finals",
      title: "Free Fire Championship Finals",
      timeRange: "TBA (Within 09:00 AM – 05:00 PM IST)",
      status: "tba",
      reportingNote: "Finals reporting timing and room lock countdown will be announced on-campus.",
      isConfirmed: false,
    },
  ],
  scheduleNotice:
    "Only the official event date and overall window (02 January 2027, 09:00 AM – 05:00 PM IST) are confirmed publicly at this stage. Individual match timings and brackets will be updated here once released by Sarvodaya College organisers.",
  leaderboard: {
    notice:
      "Official standings will be published live after verified matches conclude on 02 January 2027. No provisional or imaginary scores are displayed.",
    lastUpdatedIso: null,
    entries: {
      bgmi: [],
      freefire: [],
    },
  },
  prizes: {
    notice:
      "Official trophy designs, prize pool amounts, and certificate criteria are confirmed by the Sarvodaya College organising committee. Update values inside src/config/event.ts once published.",
    items: [
      {
        rank: "1ST",
        title: "Champions",
        reward: "Championship Trophy + Official Winner Certificates (Prize pool TBA)",
        highlight: true,
      },
      {
        rank: "2ND",
        title: "Runners-Up",
        reward: "Runner-Up Trophy + Official Merit Certificates (Prize pool TBA)",
      },
      {
        rank: "3RD",
        title: "Second Runners-Up",
        reward: "Podium Recognition + Official Merit Certificates (Prize pool TBA)",
      },
      {
        rank: "ALL",
        title: "Participants",
        reward: "Verified Student Participation Certificates (subject to college issuance)",
      },
    ],
  },
  faqs: [
    {
      id: "faq-registration-mode",
      category: "Registration",
      question: "How do registration formats differ between BGMI and Free Fire?",
      answer:
        "BGMI uses individual student registration through the approved Google Form. For Free Fire, participants should submit complete 4-player squad details — Squad Name, Captain/IGL contact, and every player's full name, IGN, and numeric Free Fire UID (plus an optional substitute if approved).",
    },
    {
      id: "faq-registration-status",
      category: "Registration",
      question: "Is registration currently open?",
      answer:
        "Yes, registration is set to Open in the event portal. Submit your entry using the official approved Google Form linked in the Registration section once published by the organisers.",
    },
    {
      id: "faq-games",
      category: "Event Day",
      question: "Which games are featured in SEN BATTLE ARENA 2027?",
      answer:
        "Two competitive mobile titles are featured: BGMI (Battlegrounds Mobile India) and Free Fire. Each title has its own interactive rulebook, scoring breakdown, match schedule slot, and dedicated leaderboard.",
    },
    {
      id: "faq-date-venue",
      category: "Event Day",
      question: "When and where is the tournament taking place?",
      answer:
        "The event is scheduled for Saturday, 02 January 2027, from 09:00 AM to 05:00 PM IST at Sarvodaya Group of College, Gondal Road, Gunatit Nagar, Malaviya Nagar, Rajkot, Gujarat, India.",
    },
    {
      id: "faq-devices",
      category: "Devices",
      question: "Are emulators, tablets, or external triggers allowed?",
      answer:
        "No. Competition is strictly for mobile smartphones using touch controls. Emulators, tablets, iPads, controllers, triggers, macros, and unauthorized third-party software are prohibited under the fair play policy.",
    },
    {
      id: "faq-bring",
      category: "Event Day",
      question: "What should I bring on tournament day?",
      answer:
        "Bring your valid college photo ID card, your updated smartphone with the game fully patched, a charger or power bank, and earphones if preferred for audio clarity.",
    },
    {
      id: "faq-schedule",
      category: "Rules",
      question: "When will exact match timings and custom room details be shared?",
      answer:
        "Only the full event window (09:00 AM – 05:00 PM IST) is confirmed right now. Individual qualifier and finals timings, lobby allocations, and room credentials will be shared directly by organisers once finalized.",
    },
    {
      id: "faq-leaderboard",
      category: "Rules",
      question: "How are tournament rankings calculated?",
      answer:
        "Standings are computed automatically using each game's placement point matrix plus elimination points, minus any official referee penalties. Ties are resolved in order using each game's published tie-breaker rules.",
    },
  ],
};
