import fs from "node:fs";
import path from "node:path";

/**
 * Minimal zero-dependency PDF 1.4 generator for clean downloadable rulebooks.
 * Produces valid multi-page A4 documents with Helvetica & Helvetica-Bold fonts.
 */
function escapePdfText(str) {
  return String(str)
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === "–" || ch === "—") return "-";
      if (ch === "·" || ch === "•") return "*";
      if (ch === "’" || ch === "‘") return "'";
      if (ch === "“" || ch === "”") return '"';
      if (ch === "×") return "x";
      if (ch === "−") return "-";
      return " ";
    })
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildPdf(doc) {
  const pageWidth = 595.28; // A4 width
  const pageHeight = 841.89; // A4 height
  const marginX = 48;
  const maxContentY = 58;

  const pages = [];
  let ops = [];
  let y = pageHeight - 56;

  const startNewPage = () => {
    if (ops.length > 0) pages.push(ops.join("\n"));
    ops = [];
    // Dark top header stripe
    ops.push("0.04 0.04 0.05 rg");
    ops.push(`0 ${pageHeight - 20} ${pageWidth} 20 re f`);
    ops.push("1.00 0.35 0.12 rg");
    ops.push(`0 ${pageHeight - 23} ${pageWidth} 3 re f`);
    y = pageHeight - 56;
  };

  const ensureSpace = (needed) => {
    if (y - needed < maxContentY) startNewPage();
  };

  const drawText = (text, font, size, colorRgb, x = marginX, lineY = y) => {
    ops.push(
      `BT /${font} ${size} Tf ${colorRgb} rg 1 0 0 1 ${x.toFixed(1)} ${lineY.toFixed(1)} Tm (${escapePdfText(text)}) Tj ET`
    );
  };

  // Page 1 cover header
  startNewPage();
  ops.push("0.04 0.04 0.05 rg");
  ops.push(`${marginX} ${y - 86} ${pageWidth - marginX * 2} 96 re f`);
  ops.push("1.00 0.35 0.12 rg");
  ops.push(`${marginX} ${y - 86} 6 96 re f`);

  drawText("SARVODAYA COLLEGE, RAJKOT  |  SEN BATTLE ARENA 2027", "F2", 9.5, "1 0.35 0.12", marginX + 20, y - 16);
  drawText(doc.title, "F2", 22, "0.96 0.96 0.97", marginX + 20, y - 44);
  drawText(doc.subtitle, "F1", 10.5, "0.72 0.75 0.80", marginX + 20, y - 66);
  y -= 114;

  // Notice bar
  ops.push("0.96 0.96 0.97 rg");
  ops.push(`${marginX} ${y - 34} ${pageWidth - marginX * 2} 36 re f`);
  ops.push("0.85 0.86 0.88 RG 0.75 w");
  ops.push(`${marginX} ${y - 34} ${pageWidth - marginX * 2} 36 re S`);
  drawText(
    "STATUS: REFERENCE RULEBOOK TEMPLATE - Confirm final values with the official college circular before match day.",
    "F2",
    8.2,
    "0.22 0.24 0.28",
    marginX + 10,
    y - 20
  );
  y -= 58;

  // Meta grid
  drawText(`Date: 02 January 2027 (Saturday)`, "F2", 9.5, "0.1 0.1 0.12", marginX, y);
  drawText(`Time: 09:00 AM - 05:00 PM IST`, "F2", 9.5, "0.1 0.1 0.12", marginX + 230, y);
  y -= 16;
  drawText(`Venue: Sarvodaya Group of College, Gondal Road, Rajkot, Gujarat`, "F1", 9, "0.3 0.32 0.36", marginX, y);
  y -= 16;
  drawText(`Registration: Open (4-Player Squad Roster for BGMI & Free Fire - No Substitute)`, "F1", 9, "0.3 0.32 0.36", marginX, y);
  y -= 26;

  // Rule sections
  for (const section of doc.sections) {
    ensureSpace(58);
    ops.push("1.00 0.35 0.12 rg");
    ops.push(`${marginX} ${y - 2} 4 14 re f`);
    drawText(section.heading.toUpperCase(), "F2", 11, "0.08 0.09 0.11", marginX + 12, y + 1);
    y -= 20;

    for (const bullet of section.items) {
      const lines = wrapText(bullet, 86);
      ensureSpace(lines.length * 13 + 6);
      lines.forEach((line, idx) => {
        if (idx === 0) {
          drawText("-", "F2", 9.5, "1 0.35 0.12", marginX + 6, y);
        }
        drawText(line, "F1", 9.3, "0.18 0.20 0.24", marginX + 18, y);
        y -= 13;
      });
      y -= 3;
    }
    y -= 12;
  }

  // Scoring matrix section
  ensureSpace(140);
  ops.push("1.00 0.35 0.12 rg");
  ops.push(`${marginX} ${y - 2} 4 14 re f`);
  drawText("SCORING SYSTEM & TIE-BREAKERS", "F2", 11, "0.08 0.09 0.11", marginX + 12, y + 1);
  y -= 22;
  drawText(`Formula: Total Points = Placement Points + (Eliminations x ${doc.elimPoint}) - Penalties`, "F2", 9.5, "0.1 0.1 0.12", marginX + 6, y);
  y -= 18;
  drawText(`Placement Matrix: ${doc.placementLine}`, "F1", 9.2, "0.2 0.22 0.26", marginX + 6, y);
  y -= 20;
  drawText("Tie-Breaker Priority:", "F2", 9.5, "0.1 0.1 0.12", marginX + 6, y);
  y -= 15;
  doc.tieBreakers.forEach((tb, i) => {
    ensureSpace(18);
    drawText(`${i + 1}. ${tb}`, "F1", 9.2, "0.2 0.22 0.26", marginX + 14, y);
    y -= 14;
  });

  // Push last page
  if (ops.length > 0) pages.push(ops.join("\n"));

  // Assemble PDF objects
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(""); // placeholder 1
  const pagesId = addObj(""); // placeholder 2
  const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const pageIds = [];
  pages.forEach((streamContent, idx) => {
    const footer = `\nBT /F1 8 Tf 0.45 0.48 0.52 rg 1 0 0 1 ${marginX} 32 Tm (SEN BATTLE ARENA 2027 - Sarvodaya College, Rajkot  |  Page ${idx + 1} of ${pages.length}) Tj ET`;
    const fullStream = streamContent + footer;
    const contentId = addObj(
      `<< /Length ${Buffer.byteLength(fullStream, "utf8")} >>\nstream\n${fullStream}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return pdf;
}

const outDir = path.resolve("public/downloads");
fs.mkdirSync(outDir, { recursive: true });

const bgmiDoc = {
  title: "BGMI TDM RULEBOOK",
  subtitle: "Battlegrounds Mobile India - 4v4 TDM (Strictly M416 Only) Rules & Scoring",
  elimPoint: 1,
  placementLine: "#1: 10 | #2: 6 | #3: 5 | #4: 4 | #5: 3 | #6: 2 | #7: 1 | #8: 1",
  tieBreakers: [
    "Higher number of TDM match victories",
    "Higher total elimination points across played matches",
    "Higher total placement points across played matches",
    "Best finishing position in the most recent match",
  ],
  sections: [
    {
      heading: "1. Eligibility & Squad Roster",
      items: [
        "Open strictly to eligible students registered through the approved Sarvodaya College 4-player squad registration process.",
        "Each BGMI squad consists of strictly 4 active players (1 Captain/IGL + 3 players). No 5th substitute player is allowed.",
        "Players must carry a valid college photo ID card on tournament day for identity verification.",
        "Account sharing or playing on behalf of another registered student is strictly prohibited.",
        "Organisers reserve the right to verify student status and in-game UID before granting lobby access.",
      ],
    },
    {
      heading: "2. Game Format & Loadout Restrictions (TDM Only)",
      items: [
        "Official competition runs on-campus on 02 January 2027 between 09:00 AM and 05:00 PM IST.",
        "BGMI is played strictly in Team Deathmatch (TDM) mode only.",
        "Strictly M416 only: every player must use the M416 assault rifle exclusively throughout the match.",
        "No Level 3 helmet and no Level 3 vest are allowed at any point during the match.",
        "No house guns allowed: picking up or using any weapon spawned inside the TDM arena/house is strictly prohibited.",
        "Squads must join the assigned custom TDM room before the announced lock time. Late arrivals may forfeit the match.",
        "Screenshots of match results must be preserved until officials record and verify scores.",
      ],
    },
    {
      heading: "3. Device Restrictions",
      items: [
        "Smartphones only. Emulators, tablets, iPads, external controllers, triggers, and keyboard/mouse adapters are prohibited.",
        "Participants are responsible for their own device battery, charger, power bank, and earphones.",
        "All game resource packs and updates must be downloaded prior to arrival at the venue.",
      ],
    },
    {
      heading: "4. Fair Play & Anti-Cheating",
      items: [
        "Maintain respectful conduct toward opponents, teammates, volunteers, and tournament officials at all times.",
        "Zero tolerance for hacks, scripts, modified APKs, config alterations, GFX tools altering gameplay, or third-party overlays.",
        "Intentional teaming across opposing squads, stream sniping, collusion, or glitch abuse is strictly prohibited.",
        "Officials may request a live screen inspection or recent apps check at any point during the event.",
      ],
    },
    {
      heading: "5. Disqualification Conditions",
      items: [
        "Using any gun other than M416, equipping a Level 3 helmet or vest, or picking up/using house guns results in immediate match forfeiture or disqualification.",
        "Confirmed use of unauthorized software, hardware, or emulators results in immediate disqualification.",
        "Providing false registration details, impersonating another student, or sharing custom room credentials externally leads to removal.",
        "Repeated failure to follow referee instructions or disruptive conduct may incur penalties or disqualification.",
      ],
    },
  ],
};

const ffDoc = {
  title: "FREE FIRE RULEBOOK",
  subtitle: "Free Fire - Competitive Rules & Scoring Reference",
  elimPoint: 1,
  placementLine: "#1: 12 | #2: 9 | #3: 8 | #4: 7 | #5: 6 | #6: 5 | #7: 4 | #8: 3 | #9: 2 | #10: 1",
  tieBreakers: [
    "Higher number of Booyahs (1st place finishes)",
    "Higher total elimination points across played matches",
    "Higher total placement points across played matches",
    "Best finishing position in the final completed match",
  ],
  sections: [
    {
      heading: "1. Eligibility & Squad Roster",
      items: [
        "Each Free Fire squad consists of strictly 4 active players (1 Captain/IGL + 3 players). No 5th substitute player is allowed.",
        "Every squad member must be an eligible student and carry a valid college photo ID card on 02 January 2027.",
        "Required squad registration details: Squad Name & Tag, Captain name & WhatsApp number, and Player 1-4 full names, exact IGNs, and numeric Free Fire UIDs.",
        "Each player may belong to only one squad; smurfing, account lending, or unapproved roster swaps are strictly prohibited.",
      ],
    },
    {
      heading: "2. Game Format",
      items: [
        "All confirmed Squad Battle Royale matches take place on-campus on 02 January 2027 within the 09:00 AM - 05:00 PM IST window.",
        "The squad captain receives confirmed lobby IDs, passwords, and match briefing updates from organisers before kickoff.",
        "All 4 squad members must report together inside the designated arena zone and retain match result screenshots until verified.",
        "Specific round counts, map rotation, and character/gun-skin attribute settings will be confirmed at briefing.",
      ],
    },
    {
      heading: "3. Device Restrictions",
      items: [
        "Handset touch controls only. PC emulators, tablets, external triggers, macros, and clip-on controllers are banned.",
        "Players should bring fully charged phones, personal charging adapters/power banks, and wired earphones if required.",
        "Ensure the latest official game client version is installed and updated prior to reporting.",
      ],
    },
    {
      heading: "4. Fair Play & Anti-Cheating",
      items: [
        "No auto-headshot scripts, panel tools, macro apps, DPI exploit tools, modified OBB/data files, or third-party injectors.",
        "Cross-team teaming, intentionally feeding eliminations, or external coaching during live rounds is disallowed.",
        "Referees reserve the right to conduct on-spot device inspections and verify installed applications.",
        "All protests must be raised immediately after the match before the next lobby starts.",
      ],
    },
    {
      heading: "5. Disqualification Conditions",
      items: [
        "Use of prohibited apps, modified clients, emulators, or hardware assists triggers immediate disqualification.",
        "Sharing custom room ID/password with unauthorized outsiders leads to instant forfeiture.",
        "False student identity, unsportsmanlike conduct, or refusal to comply with referee checks results in disqualification.",
      ],
    },
  ],
};

fs.writeFileSync(path.join(outDir, "sen-bgmi-rulebook-2027.pdf"), buildPdf(bgmiDoc), "utf8");
fs.writeFileSync(path.join(outDir, "sen-freefire-rulebook-2027.pdf"), buildPdf(ffDoc), "utf8");
console.log("Generated PDFs in", outDir);
