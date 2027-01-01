import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getAdminPin } from "@/lib/store";
import { getRegisteredFreeFireRosters } from "@/lib/tournament-state";
import {
  matchDetectionsToRosters,
  type DetectedPlayerRow,
} from "@/lib/roster-match";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB per screenshot

const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    rows: {
      type: "array",
      description:
        "Every visible player row (or squad summary row) detected across the uploaded Free Fire match result screenshot(s).",
      items: {
        type: "object",
        properties: {
          rawName: {
            type: "string",
            description:
              "Exact visible player in-game name (IGN) or label as shown in the screenshot. Preserve characters/symbols faithfully.",
          },
          rawUid: {
            type: "string",
            description:
              "Numeric player UID if visible in the screenshot, otherwise empty string.",
          },
          place: {
            type: ["integer", "null"],
            description:
              "Team finishing placement rank (1-20) for this row/squad. A BOOYAH / #1 banner means 1. Use null if rank is not visible.",
          },
          kills: {
            type: "integer",
            description:
              "Individual elimination/kill count for this player row (0 if none or unclear). If a row represents a whole team and no individual kills are shown, put the team kills here.",
          },
          matchedSquadName: {
            type: "string",
            description:
              "If this player visually matches one of the registered Free Fire squads provided in the prompt (by stylized IGN, full name, or UID), copy that exact squadName here; otherwise empty string.",
          },
          teamKillsTotal: {
            type: ["integer", "null"],
            description:
              "If the screenshot explicitly prints a separate total kills number for this player's whole team/squad block, include it here; otherwise null.",
          },
        },
        required: [
          "rawName",
          "rawUid",
          "place",
          "kills",
          "matchedSquadName",
          "teamKillsTotal",
        ],
      },
    },
  },
  required: ["rows"],
};

function normalizeMime(mime: string): string {
  const clean = mime.toLowerCase().trim();
  if (clean === "image/jpg") return "image/jpeg";
  return clean;
}

export async function POST(req: Request) {
  const adminPin = req.headers.get("x-admin-pin") ?? "";
  if (adminPin !== getAdminPin()) {
    return NextResponse.json({ error: "Invalid organiser PIN." }, { status: 401 });
  }

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ""
  ).trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Screenshot AI detection requires GEMINI_API_KEY in your server environment variables (Wasmer / .env.local). You can still use the instant Player / UID Lookup below to map players to their main team.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload payload. Send multipart/form-data with image files." },
      { status: 400 }
    );
  }

  const rawFiles = formData
    .getAll("images")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (rawFiles.length === 0) {
    return NextResponse.json(
      { error: "Please upload at least one match result screenshot." },
      { status: 400 }
    );
  }

  if (rawFiles.length > MAX_IMAGES) {
    return NextResponse.json(
      { error: `Upload up to ${MAX_IMAGES} screenshots at a time.` },
      { status: 400 }
    );
  }

  const imageInputs: Array<{
    type: "image";
    data: string;
    mime_type: string;
  }> = [];

  for (const file of rawFiles) {
    const mime = normalizeMime(file.type || "image/png");
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      return NextResponse.json(
        {
          error: `Unsupported file type "${file.type || file.name}". Upload PNG, JPG, or WebP screenshots.`,
        },
        { status: 400 }
      );
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: `"${file.name}" exceeds the 8 MB limit per screenshot.` },
        { status: 400 }
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    imageInputs.push({
      type: "image",
      data: buf.toString("base64"),
      mime_type: mime,
    });
  }

  let rosters;
  try {
    rosters = await getRegisteredFreeFireRosters();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Database error while loading registered teams.",
      },
      { status: 500 }
    );
  }

  const rosterSummary = rosters.map((r) => ({
    squadName: r.squadName,
    players: r.players.map((p) => ({
      ign: p.ign,
      fullName: p.fullName,
      uid: p.uid,
    })),
  }));

  const prompt = `You are extracting Free Fire tournament match results from screenshot(s) for SEN BATTLE ARENA 2027.

Task:
1. Read EVERY visible player/team row across all uploaded screenshot(s).
2. Free Fire screenshots often show stylized Unicode player IGNs (like ꧁༺Name༻꧂, full-width letters, clan symbols, superscript digits) instead of the registered team name.
3. For each row, extract:
   - rawName: exact visible IGN/name
   - rawUid: numeric UID if shown on screen (otherwise "")
   - place: team placement rank 1-20 (BOOYAH / 1st / #1 = 1; all players inside the same squad/team block share that team's placement rank; null if not visible)
   - kills: that player's elimination/kill count integer (usually under a skull icon / "Kills" / "Elims" / "K" column; do NOT confuse Damage/Assists/Score/Survival time with kills!)
   - matchedSquadName: compare visually against the registered roster JSON below (stylized IGN, fullName, or UID). If it matches a registered squad, copy that exact "squadName". Otherwise "".
   - teamKillsTotal: if the screenshot separately prints the whole squad's total kills, include that integer; otherwise null.
4. Ignore UI buttons, lobby headers, MVP badges that duplicate a row (unless you can extract their exact name/kills consistently), damage numbers, and decorative watermarks.
5. Never invent players or ranks that are not visible in the screenshots.

Registered Free Fire Squads & Players (JSON):
${JSON.stringify(rosterSummary)}`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      input: [
        { type: "text", text: prompt },
        ...imageInputs,
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: EXTRACTION_SCHEMA,
      },
    });

    const rawText = (interaction.output_text ?? "").trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "AI returned an empty response. Please try a clearer screenshot." },
        { status: 502 }
      );
    }

    let parsed: { rows?: DetectedPlayerRow[] };
    try {
      parsed = JSON.parse(rawText) as { rows?: DetectedPlayerRow[] };
    } catch {
      return NextResponse.json(
        { error: "Could not parse AI response JSON. Please try again." },
        { status: 502 }
      );
    }

    const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
    const matched = matchDetectionsToRosters(rows, rosters);

    return NextResponse.json({
      ok: true,
      imageCount: imageInputs.length,
      ...matched,
    });
  } catch (err) {
    console.error("[extract-match-results] Gemini error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to analyze screenshot with Gemini AI.";
    return NextResponse.json(
      { error: `Screenshot detection failed: ${message}` },
      { status: 502 }
    );
  }
}
