"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  Download,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
  Trophy,
  Sparkles,
  Globe,
} from "lucide-react";
import { EVENT_CONFIG } from "@/config/event";
import { computeLeaderboard } from "@/lib/scoring";
import {
  refreshTournamentState,
  useTournamentState,
  type PublicTournamentState,
} from "@/lib/useTournamentState";
import { SectionHeader } from "@/components/SectionHeader";
import { NumericInput } from "@/components/NumericInput";

type StudioTab = "certificate" | "point-table" | "tdm-poster";
type CertTheme = "emerald-trophy" | "obsidian" | "crimson" | "gold" | "teal" | "burgundy" | "formal";
type TableTheme = "blue" | "white" | "carbon" | "crimson" | "royal" | "amber";

interface TableRowDraft {
  id: string;
  squadName: string;
  matches: number;
  wins: number;
  placePts: number;
  kills: number;
  penalties: number;
}

const DEFAULT_TABLE_ROWS: TableRowDraft[] = [];

const AWARD_PRESETS = [
  "CHAMPION — 1ST PLACE",
  "RUNNER-UP — 2ND PLACE",
  "SECOND RUNNER-UP — 3RD PLACE",
  "MOST VALUABLE PLAYER (MVP)",
  "CERTIFICATE OF PARTICIPATION",
  "EVENT ORGANISER — TOURNAMENT MANAGEMENT",
  "STUDENT COORDINATOR — MANAGEMENT TEAM",
];

function isManagementAward(award: string): boolean {
  const upper = award.toUpperCase();
  return upper.includes("ORGANISER") || upper.includes("COORDINATOR") || upper.includes("MANAGEMENT");
}

function genCertId() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SEN27-CERT-${num}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  cx: number,
  cy: number,
  size: number,
  borderColor: string
) {
  const half = size / 2;
  ctx.save();
  drawRoundedRect(ctx, cx - half, cy - half, size, size, size * 0.14);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.028);
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  if (logo && logo.complete && logo.naturalWidth > 0) {
    const pad = size * 0.09;
    ctx.save();
    drawRoundedRect(ctx, cx - half + pad, cy - half + pad, size - pad * 2, size - pad * 2, size * 0.08);
    ctx.clip();
    ctx.drawImage(logo, cx - half + pad, cy - half + pad, size - pad * 2, size - pad * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = "#111";
    ctx.font = `700 ${Math.round(size * 0.24)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SEN", cx, cy);
  }
  ctx.restore();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  spacing: number
) {
  if (!text) return;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, chars.length - 1);
  let cursorX = centerX - totalWidth / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + spacing;
  }
  ctx.textAlign = prevAlign;
}

function downloadCanvas(canvas: HTMLCanvasElement, fileName: string) {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

interface GraphicsStudioProps {
  embedded?: boolean;
  pin?: string;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

export function GraphicsStudio({
  embedded = false,
  pin,
  onNotice,
  onError,
}: GraphicsStudioProps) {
  const liveState = useTournamentState();
  const [tab, setTab] = useState<StudioTab>("certificate");
  const [syncing, setSyncing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [studioStatus, setStudioStatus] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const autoSyncedRef = useRef(false);

  // Load official uploaded college logo + emerald crystal trophy backdrop + trigger re-render once self-hosted fonts finish loading
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [emeraldTrophyImg, setEmeraldTrophyImg] = useState<HTMLImageElement | null>(null);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLogoImg(img);
    img.src = "/images/sen-college-logo.png";

    const trophyBg = new Image();
    trophyBg.crossOrigin = "anonymous";
    trophyBg.onload = () => setEmeraldTrophyImg(trophyBg);
    trophyBg.src = "/images/cert-trophy-emerald.jpg";

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => setFontsLoaded(true));
    }
  }, []);

  const getFontStack = (cssVar: string, fallback: string) => {
    if (typeof window === "undefined") return fallback;
    const v = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
    return v ? `${v}, ${fallback}` : fallback;
  };
  void fontsLoaded;

  // Certificate state
  const [certTheme, setCertTheme] = useState<CertTheme>("emerald-trophy");
  const [certAward, setCertAward] = useState<string>(AWARD_PRESETS[0]);
  const [certRecipient, setCertRecipient] = useState<string>("Aarav Patel");
  const [certSquad, setCertSquad] = useState<string>("Team Jigar");
  const [certGame, setCertGame] = useState<string>("Free Fire (Squad BR)");
  const [certDate, setCertDate] = useState<string>("02 January 2027");
  const [certId, setCertId] = useState<string>("SEN27-CERT-2027");

  // Point table state (Free Fire only — BGMI is 4v4 TDM)
  const [tableTheme, setTableTheme] = useState<TableTheme>("blue");
  const [tableHeading, setTableHeading] = useState<string>("OVERALL STANDINGS");
  const [tableStage, setTableStage] = useState<string>("OVERALL STANDINGS");
  const [tableRows, setTableRows] = useState<TableRowDraft[]>(DEFAULT_TABLE_ROWS);
  const [tableMatchCount, setTableMatchCount] = useState<number>(0);

  // BGMI TDM Poster state
  const [tdmMode, setTdmMode] = useState<"winner" | "versus">("winner");
  const [tdmStage, setTdmStage] = useState<string>("CHAMPIONSHIP FINALS");
  const [tdmTeamA, setTdmTeamA] = useState<string>("Team Phoenix");
  const [tdmScoreA, setTdmScoreA] = useState<number>(40);
  const [tdmTeamB, setTdmTeamB] = useState<string>("Rajkot Royals");
  const [tdmScoreB, setTdmScoreB] = useState<number>(34);
  const [tdmMvp, setTdmMvp] = useState<string>("CAPT×GHOST");

  const certCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tableCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tdmCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // --- Draw Certificate (Emerald Trophy: 1920x1080 16:9 | Classic Themes: 1920x1357 A4 landscape) ---
  const renderCertificate = useCallback(() => {
    const canvas = certCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const displayFont = getFontStack("--font-barlow-condensed", "Impact, sans-serif");
    const sansFont = getFontStack("--font-space-grotesk", "system-ui, sans-serif");
    const monoFont = getFontStack("--font-jetbrains-mono", "ui-monospace, monospace");

    if (certTheme === "emerald-trophy") {
      const W = 1920;
      const H = 1080;
      canvas.width = W;
      canvas.height = H;

      // Fallback smooth emerald studio backdrop while JPG loads
      const bgGrad = ctx.createRadialGradient(860, 120, 80, 1180, 540, 1380);
      bgGrad.addColorStop(0, "#0A6A4B");
      bgGrad.addColorStop(0.45, "#053324");
      bgGrad.addColorStop(1, "#010C08");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      if (emeraldTrophyImg && emeraldTrophyImg.complete && emeraldTrophyImg.naturalWidth > 0) {
        const sc = Math.max(W / emeraldTrophyImg.naturalWidth, H / emeraldTrophyImg.naturalHeight);
        const dw = emeraldTrophyImg.naturalWidth * sc;
        const dh = emeraldTrophyImg.naturalHeight * sc;
        ctx.drawImage(emeraldTrophyImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }

      // Soft dark emerald radial readability vignette behind right text zone
      const textShade = ctx.createRadialGradient(1290, 540, 80, 1290, 540, 690);
      textShade.addColorStop(0, "rgba(1, 22, 15, 0.24)");
      textShade.addColorStop(1, "rgba(1, 12, 8, 0.0)");
      ctx.fillStyle = textShade;
      ctx.fillRect(620, 0, W - 620, H);

      // Subtle official SEN college badge top-right
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        drawLogoBadge(ctx, logoImg, W - 96, 92, 84, "rgba(130, 232, 192, 0.65)");
      }

      const CX = 1288;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      const isMvp = certAward.toUpperCase().includes("MVP");
      const isChamp = certAward.toUpperCase().includes("1ST");
      const isRunner = certAward.toUpperCase().includes("2ND");
      const isThird = certAward.toUpperCase().includes("3RD");
      const isOrganiser = certAward.toUpperCase().includes("ORGANISER");
      const isCoordinator = certAward.toUpperCase().includes("COORDINATOR");
      const isMgmt = isManagementAward(certAward);
      const gameShort = certGame.toUpperCase().includes("BGMI") && !certGame.toUpperCase().includes("FREE FIRE")
        ? "BGMI"
        : "Free Fire";

      const headlineSecond = isMgmt ? "Of Appreciation" : "Of Achievement";

      const awardLine = isOrganiser
        ? "Event Organiser"
        : isCoordinator
          ? "Student Coordinator"
          : isMvp
            ? `MVP — ${gameShort}`
            : isChamp
              ? `Champion — ${gameShort}`
              : isRunner
                ? `Runner-Up — ${gameShort}`
                : isThird
                  ? `2nd Runner-Up — ${gameShort}`
                  : `Participant — ${gameShort}`;

      const subBadge = isMgmt
        ? "Tournament Management"
        : isMvp || isChamp || isRunner || isThird
          ? "Certificate Of Excellence"
          : "SEN Battle Arena 2027";

      const citation = isOrganiser
        ? "For Successfully Organising & Managing SEN Battle Arena 2027"
        : isCoordinator
          ? "For Managing & Coordinating SEN Battle Arena 2027"
          : isMvp
            ? "For Achieving MVP In The Tournament"
            : isChamp
              ? "For Winning 1st Place In SEN Battle Arena 2027"
              : isRunner
                ? "For Securing 2nd Place In SEN Battle Arena 2027"
                : isThird
                  ? "For Securing 3rd Place In SEN Battle Arena 2027"
                  : "For Participating In SEN Battle Arena 2027";

      // Main Stacked Headline ("Certificate / Of Achievement" or "Of Appreciation")
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 94px ${sansFont}`;
      ctx.fillText("Certificate", CX, 224);
      ctx.font = `700 88px ${sansFont}`;
      ctx.fillText(headlineSecond, CX, 314);
      ctx.restore();

      // Proudly presented to
      ctx.fillStyle = "#E6F4EE";
      ctx.font = `400 30px ${sansFont}`;
      ctx.fillText("Proudly presented to", CX, 376);

      // Award + Game Line
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 44px ${sansFont}`;
      drawTrackedText(ctx, awardLine, CX, 488, 2.2);

      // Tracked Subtitle
      ctx.fillStyle = "#C3ECDB";
      ctx.font = `700 24px ${sansFont}`;
      drawTrackedText(ctx, subBadge, CX, 558, 6.2);

      // Recipient / Player Name (auto-scales smoothly for long names)
      const recipient = (certRecipient || "Player Name").trim();
      let recSize = 90;
      ctx.font = `700 ${recSize}px ${sansFont}`;
      while (recSize > 52 && ctx.measureText(recipient).width > 980) {
        recSize -= 4;
        ctx.font = `700 ${recSize}px ${sansFont}`;
      }
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = "#FFFFFF";
      drawTrackedText(ctx, recipient, CX, 682, recSize > 74 ? 2.5 : 1.2);
      ctx.restore();

      // Optional Squad / Role line (kept clean & understated)
      const hasSquad = certSquad.trim().length > 0;
      if (hasSquad) {
        ctx.fillStyle = "#95E4C5";
        ctx.font = `600 23px ${monoFont}`;
        drawTrackedText(
          ctx,
          `${isMgmt ? "ROLE" : "SQUAD"}: ${certSquad.trim().toUpperCase()}`,
          CX,
          730,
          2.4
        );
      }

      // Citation line
      ctx.fillStyle = "#EEF8F3";
      ctx.font = `600 27px ${sansFont}`;
      drawTrackedText(ctx, citation, CX, hasSquad ? 792 : 768, 0.8);

      // Date Block (no event time, no signature!)
      const dateLabelY = hasSquad ? 876 : 860;
      ctx.fillStyle = "#BBEAD7";
      ctx.font = `700 19px ${sansFont}`;
      drawTrackedText(ctx, "DATE", CX, dateLabelY, 6.5);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 33px ${sansFont}`;
      ctx.fillText((certDate || "02 January 2027").trim(), CX, dateLabelY + 46);

      // Subtle official ID & org footer bottom-right
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(187, 234, 215, 0.52)";
      ctx.font = `500 15px ${monoFont}`;
      ctx.fillText(`SARVODAYA GROUP OF COLLEGE, RAJKOT   •   ${certId}`, W - 52, H - 36);
      return;
    }

    const W = 1920;
    const H = 1357;
    canvas.width = W;
    canvas.height = H;

    const isFormal = certTheme === "formal";
    const themeMap: Record<Exclude<CertTheme, "emerald-trophy">, { bg1: string; bg2: string; accent: string; gold: string; ink: string; sub: string }> = {
      obsidian: { bg1: "#0A0B0F", bg2: "#141720", accent: "#FF5A1F", gold: "#F5B041", ink: "#F4F5F7", sub: "#A9B0BC" },
      crimson: { bg1: "#140708", bg2: "#260A0B", accent: "#E03124", gold: "#F5B041", ink: "#F4F5F7", sub: "#D0B4B4" },
      gold: { bg1: "#141006", bg2: "#291E08", accent: "#D4A024", gold: "#F7D372", ink: "#FFF9EA", sub: "#CFC2A1" },
      teal: { bg1: "#061417", bg2: "#0B2B30", accent: "#17B8A6", gold: "#F0C969", ink: "#F0FAFA", sub: "#A2C4C4" },
      burgundy: { bg1: "#19060E", bg2: "#330B1D", accent: "#C92C6D", gold: "#F2C66D", ink: "#FFF5F9", sub: "#CFAFC0" },
      formal: { bg1: "#FFFDF7", bg2: "#F4EEE1", accent: "#C93322", gold: "#B38222", ink: "#14161C", sub: "#4A5060" },
    };
    const palette = themeMap[certTheme];
    const accent = palette.accent;
    const gold = palette.gold;
    const bg1 = palette.bg1;
    const bg2 = palette.bg2;
    const ink = palette.ink;
    const subInk = palette.sub;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric accent stripes
    ctx.save();
    ctx.globalAlpha = isFormal ? 0.05 : 0.08;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(520, 0);
    ctx.lineTo(140, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, H);
    ctx.lineTo(W - 520, H);
    ctx.lineTo(W - 140, 0);
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle diagonal watermark of logo
    if (logoImg && logoImg.complete) {
      ctx.save();
      ctx.globalAlpha = isFormal ? 0.04 : 0.035;
      ctx.drawImage(logoImg, W / 2 - 290, H / 2 - 290, 580, 580);
      ctx.restore();
    }

    // Outer & inner ornamental borders
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = isFormal ? "rgba(179,130,34,0.45)" : "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    // Corner accent brackets
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x, y + dy * 72);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * 72, y);
      ctx.stroke();
    };
    drawCorner(36, 36, 1, 1);
    drawCorner(W - 36, 36, -1, 1);
    drawCorner(36, H - 36, 1, -1);
    drawCorner(W - 36, H - 36, -1, -1);

    // College Logo emblem centered top
    drawLogoBadge(ctx, logoImg, W / 2, 200, 178, gold);

    // College & Event Heading
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = gold;
    ctx.font = "700 26px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("SARVODAYA GROUP OF COLLEGE, RAJKOT", W / 2, 344);

    ctx.fillStyle = accent;
    ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("SEN BATTLE ARENA 2027  •  OFFICIAL ESPORTS CHAMPIONSHIP", W / 2, 382);

    // Classic certificate font stacks already initialized at top of renderCertificate

    // Certificate main title (MVP -> Excellence, Management -> Appreciation)
    const isMvp = certAward.toUpperCase().includes("MVP");
    const isMgmt = isManagementAward(certAward);
    ctx.fillStyle = ink;
    ctx.font = `700 84px ${displayFont}`;
    ctx.fillText(
      isMgmt
        ? "CERTIFICATE OF APPRECIATION"
        : isMvp
          ? "CERTIFICATE OF EXCELLENCE"
          : "CERTIFICATE OF ACHIEVEMENT",
      W / 2,
      488
    );

    // Award ribbon pill
    const ribbonText = (certAward || "CHAMPION").toUpperCase();
    ctx.font = `700 28px ${monoFont}`;
    const ribbonW = Math.max(460, ctx.measureText(ribbonText).width + 90);
    drawRoundedRect(ctx, W / 2 - ribbonW / 2, 518, ribbonW, 56, 8);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(ribbonText, W / 2, 546);
    ctx.textBaseline = "alphabetic";

    // Proudly presented to
    ctx.fillStyle = subInk;
    ctx.font = `500 26px ${sansFont}`;
    ctx.fillText("This certificate is proudly presented to", W / 2, 650);

    // Recipient name
    const recipient = (certRecipient || "Participant Name").trim();
    const recSize = recipient.length > 26 ? 68 : recipient.length > 18 ? 82 : 96;
    ctx.fillStyle = isFormal ? "#11131A" : "#FFFFFF";
    ctx.font = `800 ${recSize}px Georgia, 'Times New Roman', serif`;
    ctx.fillText(recipient, W / 2, 756);

    // Underline below name
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 420, 784);
    ctx.lineTo(W / 2 + 420, 784);
    ctx.stroke();

    // Squad / Role subtitle
    const squadLine = isMgmt
      ? certSquad.trim()
        ? `Role / Team: ${certSquad.trim()}   •   ${certGame}`
        : `${certGame}`
      : certSquad.trim()
        ? `Representing Squad: ${certSquad.trim()}   •   ${certGame}`
        : `Competing in ${certGame}`;
    ctx.fillStyle = accent;
    ctx.font = `700 28px ${sansFont}`;
    ctx.fillText(squadLine, W / 2, 842);

    // Citation text
    ctx.fillStyle = subInk;
    ctx.font = `400 26px ${sansFont}`;
    ctx.fillText(
      isMgmt
        ? "for dedicated leadership, coordination, and successful management of"
        : "for outstanding sportsmanship, teamwork, and competitive excellence at",
      W / 2,
      904
    );
    ctx.fillStyle = ink;
    ctx.font = `600 27px ${sansFont}`;
    ctx.fillText(
      `SEN BATTLE ARENA 2027  —  Held on ${certDate}`,
      W / 2,
      946
    );
    ctx.fillStyle = subInk;
    ctx.font = `400 23px ${sansFont}`;
    ctx.fillText(
      "Sarvodaya Group of College, Gondal Road, Rajkot, Gujarat 360004",
      W / 2,
      984
    );

    // Center Official Seal with flanking ornamental dividers (no signature section)
    const sealY = 1126;
    ctx.strokeStyle = isFormal ? "rgba(179,130,34,0.45)" : "rgba(245,176,65,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(320, sealY);
    ctx.lineTo(W / 2 - 104, sealY);
    ctx.moveTo(W / 2 + 104, sealY);
    ctx.lineTo(W - 320, sealY);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, sealY, 68, 0, Math.PI * 2);
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2, sealY, 58, 0, Math.PI * 2);
    ctx.strokeStyle = isFormal ? "#FFFDF7" : "#0A0B0F";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = isFormal ? "#1A1200" : "#0A0B0F";
    ctx.font = "800 18px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("OFFICIAL", W / 2, sealY - 10);
    ctx.font = "800 24px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("2027", W / 2, sealY + 18);
    ctx.restore();

    // Certificate ID footer
    ctx.fillStyle = isFormal ? "#6A7182" : "#6E7685";
    ctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`CERTIFICATE ID: ${certId}   |   VERIFY: sen-battle-arena-2027.wasmer.app`, W / 2, 1252);
  }, [
    certTheme,
    certAward,
    certRecipient,
    certSquad,
    certGame,
    certDate,
    certId,
    logoImg,
    emeraldTrophyImg,
  ]);

  // --- Draw Free Fire Point Table Poster (1600x1080) ---
  const renderPointTable = useCallback(() => {
    const canvas = tableCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1600;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    const isLight = tableTheme === "white";
    const palettes: Record<TableTheme, { bg1: string; bg2: string; accent: string; headBg: string; text: string; sub: string; rowA: string; rowB: string }> = {
      blue: { bg1: "#071022", bg2: "#0D1F45", accent: "#2F80ED", headBg: "#122652", text: "#F4F7FF", sub: "#9BB0D4", rowA: "rgba(47,128,237,0.14)", rowB: "rgba(255,255,255,0.035)" },
      white: { bg1: "#F4F6FA", bg2: "#E7ECF4", accent: "#E03124", headBg: "#121722", text: "#11151E", sub: "#525D73", rowA: "#FFFFFF", rowB: "#EDF1F7" },
      carbon: { bg1: "#090A0D", bg2: "#151822", accent: "#FF5A1F", headBg: "#161922", text: "#F4F5F7", sub: "#A9B0BC", rowA: "rgba(255,255,255,0.065)", rowB: "rgba(255,255,255,0.025)" },
      crimson: { bg1: "#140708", bg2: "#280B0C", accent: "#E03124", headBg: "#2E0F11", text: "#FFF5F5", sub: "#D1B0B0", rowA: "rgba(224,49,36,0.16)", rowB: "rgba(255,255,255,0.03)" },
      royal: { bg1: "#110924", bg2: "#241047", accent: "#A855F7", headBg: "#2A1552", text: "#FAF5FF", sub: "#C4B5FD", rowA: "rgba(168,85,247,0.16)", rowB: "rgba(255,255,255,0.035)" },
      amber: { bg1: "#161106", bg2: "#2C1F08", accent: "#F5B041", headBg: "#33250B", text: "#FFFBEB", sub: "#D6C596", rowA: "rgba(245,176,65,0.16)", rowB: "rgba(255,255,255,0.035)" },
    };
    const tp = palettes[tableTheme];
    const accent = tp.accent;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, tp.bg1);
    grad.addColorStop(1, tp.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Top bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, 10);

    // Faint grid lines
    ctx.save();
    ctx.strokeStyle = isLight ? "rgba(17,21,30,0.045)" : "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.restore();

    // Header Logo + Title
    drawLogoBadge(ctx, logoImg, 134, 124, 124, isLight ? accent : "#F5B041");

    ctx.textAlign = "left";
    ctx.fillStyle = isLight ? accent : "#F5B041";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("SEN BATTLE ARENA 2027  •  SARVODAYA COLLEGE, RAJKOT", 224, 96);

    const displayFont = getFontStack("--font-barlow-condensed", "Impact, sans-serif");
    ctx.fillStyle = tp.text;
    ctx.font = `700 66px ${displayFont}`;
    ctx.fillText(tableHeading.toUpperCase(), 224, 162);

    const filledRows = tableRows.filter((r) => r.squadName.trim().length > 0);
    const derivedMatches =
      tableMatchCount > 0
        ? tableMatchCount
        : filledRows.reduce((mx, r) => Math.max(mx, r.matches), 0);

    // Right pills: X MATCHES · Y TEAMS (Vinci-Suite style)
    drawRoundedRect(ctx, W - 456, 72, 382, 48, 6);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `FREE FIRE  •  ${derivedMatches} ${derivedMatches === 1 ? "MATCH" : "MATCHES"}  •  ${filledRows.length} TEAMS`,
      W - 265,
      96
    );
    ctx.textBaseline = "alphabetic";

    ctx.textAlign = "right";
    ctx.fillStyle = tp.sub;
    ctx.font = "600 17px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`${tableStage.toUpperCase()}  •  SKILLS ON  •  GUN ATTR. OFF`, W - 74, 158);

    // Table header bar (exact Vinci-Suite order: R | TEAM NAME | M | PP | KP | B | TP)
    const tx = 74;
    const tw = W - 148;
    const ty = 216;
    ctx.fillStyle = tp.headBg;
    ctx.fillRect(tx, ty, tw, 58);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 58);
    ctx.lineTo(tx + tw, ty + 58);
    ctx.stroke();

    const cols = [
      { label: "R", x: tx + 52, align: "center" as const },
      { label: "TEAM NAME", x: tx + 130, align: "left" as const },
      { label: "M", x: tx + 810, align: "center" as const },
      { label: "PP", x: tx + 945, align: "center" as const },
      { label: "KP", x: tx + 1085, align: "center" as const },
      { label: "B", x: tx + 1225, align: "center" as const },
      { label: "TP", x: tx + 1378, align: "center" as const },
    ];
    ctx.fillStyle = isLight ? "#E2E8F0" : "#9AA3B5";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, monospace";
    cols.forEach((c) => {
      ctx.textAlign = c.align;
      ctx.fillText(c.label, c.x, ty + 36);
    });

    // Sort rows by computed total DESC (Vinci-Suite tie-breakers: TP -> B -> KP -> PP)
    const sorted = [...filledRows]
      .map((r) => ({ ...r, total: r.placePts + r.kills - r.penalties }))
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.kills !== a.kills) return b.kills - a.kills;
        return b.placePts - a.placePts;
      })
      .slice(0, 12);

    const rowH = Math.min(72, Math.max(54, Math.floor(724 / Math.max(sorted.length, 1))));
    let ry = ty + 72;

    if (sorted.length === 0) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = tp.sub;
      ctx.font = "600 24px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("NO TEAMS YET  •  CLICK SYNC LIVE OR ADD ROW", W / 2, ty + 380);
    }

    sorted.forEach((row, idx) => {
      const rank = idx + 1;
      const isTop = rank <= 3;
      const rankColor =
        rank === 1 ? "#D9920B" : rank === 2 ? (isLight ? "#64748B" : "#CBD2DC") : rank === 3 ? "#C26D32" : tp.sub;

      ctx.fillStyle = isTop ? tp.rowA : idx % 2 === 0 ? tp.rowB : isLight ? "#F8FAFC" : "rgba(0,0,0,0.22)";
      ctx.fillRect(tx, ry, tw, rowH - 8);
      if (isTop) {
        ctx.fillStyle = rankColor;
        ctx.fillRect(tx, ry, 8, rowH - 8);
      }

      const cy = ry + (rowH - 8) / 2;
      ctx.textBaseline = "middle";

      ctx.textAlign = "center";
      ctx.fillStyle = rankColor;
      ctx.font = `700 30px ${displayFont}`;
      ctx.fillText(String(rank).padStart(2, "0"), cols[0].x, cy);

      ctx.textAlign = "left";
      ctx.fillStyle = tp.text;
      ctx.font = "700 25px 'Space Grotesk', system-ui, sans-serif";
      ctx.fillText(row.squadName.toUpperCase().slice(0, 26), cols[1].x, cy);

      ctx.textAlign = "center";
      ctx.fillStyle = tp.sub;
      ctx.font = "700 23px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(String(row.matches), cols[2].x, cy);
      ctx.fillStyle = tp.text;
      ctx.fillText(String(row.placePts), cols[3].x, cy);
      ctx.fillText(String(row.kills), cols[4].x, cy);
      ctx.fillStyle = row.wins > 0 ? (isLight ? "#B45309" : "#F5B041") : tp.sub;
      ctx.fillText(row.wins > 0 ? String(row.wins) : "—", cols[5].x, cy);

      // Total highlight badge
      drawRoundedRect(ctx, cols[6].x - 52, cy - 22, 104, 44, 6);
      ctx.fillStyle = rank === 1 ? "#F5B041" : accent;
      ctx.fill();
      ctx.fillStyle = rank === 1 ? "#0A0B0F" : "#FFFFFF";
      ctx.font = "800 27px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(String(row.total), cols[6].x, cy + 1);

      ry += rowH;
    });

    // Footer bar
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = tp.sub;
    ctx.font = "600 17px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "left";
    ctx.fillText("02 JAN 2027  •  09:00 AM – 12:00 PM IST  •  M = MATCHES  •  B = BOOYAH  •  PP = PLACE  •  KP = KILLS", tx, H - 36);
    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.fillText("sen-battle-arena-2027.wasmer.app", W - 74, H - 36);
  }, [tableTheme, tableHeading, tableStage, tableRows, tableMatchCount, logoImg]);

  // --- Draw BGMI TDM Poster (1440x1440 Instagram Square) ---
  const renderTdmPoster = useCallback(() => {
    const canvas = tdmCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1440;
    const H = 1440;
    canvas.width = W;
    canvas.height = H;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#090A0D");
    grad.addColorStop(0.55, "#151822");
    grad.addColorStop(1, "#21110A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Top & bottom molten orange bars
    ctx.fillStyle = "#FF5A1F";
    ctx.fillRect(0, 0, W, 12);
    ctx.fillRect(0, H - 12, W, 12);

    // Outer frame
    ctx.strokeStyle = "rgba(255,90,31,0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Logo centered top
    drawLogoBadge(ctx, logoImg, W / 2, 185, 160, "#F5B041");

    ctx.textAlign = "center";
    ctx.fillStyle = "#F5B041";
    ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("SARVODAYA COLLEGE, RAJKOT  •  SEN BATTLE ARENA 2027", W / 2, 316);

    // Badge
    const pill = `BGMI 4v4 TDM  •  ${tdmStage.toUpperCase()}`;
    ctx.font = "700 24px ui-monospace, SFMono-Regular, monospace";
    const pw = ctx.measureText(pill).width + 72;
    drawRoundedRect(ctx, W / 2 - pw / 2, 348, pw, 52, 8);
    ctx.fillStyle = "#FF5A1F";
    ctx.fill();
    ctx.fillStyle = "#0A0B0F";
    ctx.textBaseline = "middle";
    ctx.fillText(pill, W / 2, 374);
    ctx.textBaseline = "alphabetic";

    if (tdmMode === "winner") {
      ctx.fillStyle = "#A9B0BC";
      ctx.font = "700 32px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("MATCH CHAMPIONS", W / 2, 540);

      const winner = tdmTeamA.trim() || "WINNER SQUAD";
      const ws = winner.length > 18 ? 84 : 112;
      const displayFont = getFontStack("--font-barlow-condensed", "Impact, sans-serif");
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 ${ws}px ${displayFont}`;
      ctx.fillText(winner.toUpperCase(), W / 2, 668);

      ctx.fillStyle = "#F5B041";
      ctx.fillRect(W / 2 - 220, 712, 440, 6);

      // Score readout box
      drawRoundedRect(ctx, W / 2 - 300, 770, 600, 170, 14);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.strokeStyle = "#F5B041";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#F5B041";
      ctx.font = "800 84px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(`${tdmScoreA} — ${tdmScoreB}`, W / 2, 868);
      ctx.fillStyle = "#A9B0BC";
      ctx.font = "600 22px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(`VS  ${tdmTeamB.toUpperCase()}`, W / 2, 916);

      if (tdmMvp.trim()) {
        ctx.fillStyle = "#FF8447";
        ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText("MOST VALUABLE PLAYER", W / 2, 1046);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 44px 'Space Grotesk', system-ui, sans-serif";
        ctx.fillText(tdmMvp.trim().toUpperCase(), W / 2, 1098);
      }
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 68px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText("TDM MATCH RESULT", W / 2, 520);

      // Left Team Card
      drawRoundedRect(ctx, 110, 588, 520, 420, 14);
      ctx.fillStyle = tdmScoreA >= tdmScoreB ? "rgba(255,90,31,0.16)" : "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.strokeStyle = tdmScoreA >= tdmScoreB ? "#FF5A1F" : "rgba(255,255,255,0.14)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#F4F5F7";
      ctx.font = "800 44px 'Space Grotesk', system-ui, sans-serif";
      ctx.fillText((tdmTeamA || "TEAM A").toUpperCase().slice(0, 16), 370, 710);
      ctx.fillStyle = tdmScoreA >= tdmScoreB ? "#F5B041" : "#A9B0BC";
      ctx.font = "800 132px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(String(tdmScoreA), 370, 880);
      if (tdmScoreA > tdmScoreB) {
        ctx.fillStyle = "#F5B041";
        ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText("★ WINNER", 370, 956);
      }

      // VS Emblem
      ctx.fillStyle = "#FF5A1F";
      ctx.font = "800 58px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText("VS", W / 2, 818);

      // Right Team Card
      drawRoundedRect(ctx, W - 630, 588, 520, 420, 14);
      ctx.fillStyle = tdmScoreB > tdmScoreA ? "rgba(255,90,31,0.16)" : "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.strokeStyle = tdmScoreB > tdmScoreA ? "#FF5A1F" : "rgba(255,255,255,0.14)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#F4F5F7";
      ctx.font = "800 44px 'Space Grotesk', system-ui, sans-serif";
      ctx.fillText((tdmTeamB || "TEAM B").toUpperCase().slice(0, 16), W - 370, 710);
      ctx.fillStyle = tdmScoreB > tdmScoreA ? "#F5B041" : "#A9B0BC";
      ctx.font = "800 132px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(String(tdmScoreB), W - 370, 880);
      if (tdmScoreB > tdmScoreA) {
        ctx.fillStyle = "#F5B041";
        ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText("★ WINNER", W - 370, 956);
      }

      if (tdmMvp.trim()) {
        ctx.fillStyle = "#A9B0BC";
        ctx.font = "700 24px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(`MVP:  ${tdmMvp.trim().toUpperCase()}`, W / 2, 1086);
      }
    }

    // Rule strip & footer
    ctx.fillStyle = "#A9B0BC";
    ctx.font = "600 20px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("STRICTLY M416 ONLY  •  NO LEVEL 3 GEAR  •  NO HOUSE GUNS", W / 2, 1264);
    ctx.fillStyle = "#6E7685";
    ctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("02 JAN 2027  •  09:00 AM – 12:00 PM IST  •  sen-battle-arena-2027.wasmer.app", W / 2, 1324);
  }, [tdmMode, tdmStage, tdmTeamA, tdmScoreA, tdmTeamB, tdmScoreB, tdmMvp, logoImg]);

  useEffect(() => {
    if (tab === "certificate") renderCertificate();
    if (tab === "point-table") renderPointTable();
    if (tab === "tdm-poster") renderTdmPoster();
  }, [tab, fontsLoaded, renderCertificate, renderPointTable, renderTdmPoster]);

  const applyLiveStateToTable = useCallback((stateData: PublicTournamentState | null) => {
    const scoring = stateData?.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring!;
    const entries = stateData?.leaderboard?.entries?.freefire ?? EVENT_CONFIG.leaderboard.entries.freefire;
    const computed = computeLeaderboard("freefire", entries, scoring);
    const liveMatchCount =
      stateData?.freefireMatches?.length ??
      computed.reduce((mx, r) => Math.max(mx, r.matchesPlayed), 0);
    setTableMatchCount(liveMatchCount);
    setTableStage(
      liveMatchCount > 0
        ? `LIVE STANDINGS · ${liveMatchCount} ${liveMatchCount === 1 ? "MATCH" : "MATCHES"}`
        : "OVERALL STANDINGS"
    );
    if (computed.length === 0) return { teams: 0, matches: liveMatchCount };
    setTableRows(
      computed.map((row) => ({
        id: row.id,
        squadName: row.squadName,
        matches: row.matchesPlayed,
        wins: row.wins,
        placePts: row.placementPoints,
        kills: row.eliminationPoints,
        penalties: 0,
      }))
    );
    return { teams: computed.length, matches: liveMatchCount };
  }, []);

  // Auto-sync once from server when opening Point Table tab if live teams exist
  useEffect(() => {
    if (tab !== "point-table" || autoSyncedRef.current) return;
    if ((liveState?.leaderboard?.entries?.freefire?.length ?? 0) > 0) {
      autoSyncedRef.current = true;
      applyLiveStateToTable(liveState);
    }
  }, [tab, liveState, applyLiveStateToTable]);

  const syncFromLiveStandings = async () => {
    setSyncing(true);
    setStudioStatus(null);
    try {
      const fresh = await refreshTournamentState();
      if (!fresh) {
        const msg = "Could not fetch live standings from server.";
        setStudioStatus({ kind: "err", msg });
        onError?.(msg);
        return;
      }
      const res = applyLiveStateToTable(fresh);
      autoSyncedRef.current = true;
      const msg =
        res.teams > 0
          ? `Synced ${res.teams} ${res.teams === 1 ? "team" : "teams"} · ${res.matches} ${res.matches === 1 ? "match" : "matches"} from live site.`
          : "No live Free Fire teams or matches found yet.";
      setStudioStatus({ kind: "ok", msg });
      onNotice?.(msg);
    } finally {
      setSyncing(false);
    }
  };

  const publishPointTableToSite = async () => {
    if (!pin) {
      const msg = "Open Certs & Studio from /admin to publish directly to the live site.";
      setStudioStatus({ kind: "err", msg });
      onError?.(msg);
      return;
    }
    const filled = tableRows.filter((r) => r.squadName.trim().length > 0);
    if (filled.length === 0) {
      const msg = "Add at least one team row before publishing to the live site.";
      setStudioStatus({ kind: "err", msg });
      onError?.(msg);
      return;
    }

    setPublishing(true);
    setStudioStatus(null);
    try {
      const scoring = liveState?.freefireScoring ?? EVENT_CONFIG.games.freefire.scoring!;
      const elimPt = scoring.eliminationPoint > 0 ? scoring.eliminationPoint : 1;
      const entriesPayload = filled.map((row, idx) => ({
        id: row.id || `ff-studio-${idx + 1}`,
        squadName: row.squadName.trim(),
        matchesPlayed: Math.max(0, Math.floor(Number(row.matches) || 0)),
        placements: Array.from({ length: Math.max(0, Math.floor(Number(row.wins) || 0)) }, () => 1),
        placementPointsOverride: Math.max(0, Number(row.placePts) || 0),
        eliminations: Math.max(0, Number(row.kills) || 0) / elimPt,
        penalties: 0,
      }));

      const res = await fetch("/api/tournament-state", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": pin,
        },
        body: JSON.stringify({
          leaderboard: {
            entries: {
              freefire: entriesPayload,
            },
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Failed to publish point table to live site.";
        setStudioStatus({ kind: "err", msg });
        onError?.(msg);
        return;
      }

      await refreshTournamentState();
      const msg = `Published ${filled.length} ${filled.length === 1 ? "team" : "teams"} to the live leaderboard (/#leaderboard)!`;
      setStudioStatus({ kind: "ok", msg });
      onNotice?.(msg);
    } catch {
      const msg = "Network error while publishing to the live site.";
      setStudioStatus({ kind: "err", msg });
      onError?.(msg);
    } finally {
      setPublishing(false);
    }
  };

  const handleDownload = () => {
    if (tab === "certificate" && certCanvasRef.current) {
      const safe = (certRecipient || "certificate").replace(/[^a-zA-Z0-9_-]+/g, "_");
      downloadCanvas(certCanvasRef.current, `SEN27-Certificate-${safe}.png`);
    } else if (tab === "point-table" && tableCanvasRef.current) {
      downloadCanvas(tableCanvasRef.current, `SEN27-FreeFire-PointTable.png`);
    } else if (tab === "tdm-poster" && tdmCanvasRef.current) {
      downloadCanvas(tdmCanvasRef.current, `SEN27-BGMI-TDM-${tdmMode}.png`);
    }
  };

  const inputCls =
    "w-full border border-white/15 bg-carbon-900 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none";
  const labelCls =
    "block font-mono text-[10px] tracking-[0.14em] uppercase text-ink-secondary mb-1";

  const content = (
    <div className={embedded ? "space-y-6" : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"}>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-white/12 bg-carbon-900 p-5 cut-tr">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
              Admin Only · Official Graphics &amp; Certificate Suite
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-ink-primary mt-0.5">
              Certificates &amp; Result Studio
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Create official certificates with the Sarvodaya College logo, Free Fire point tables, and BGMI 4v4 TDM posters.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
          >
            <Download className="h-4 w-4" strokeWidth={2} />
            Download PNG
          </button>
        </div>
      ) : (
        <SectionHeader
          index="06"
          eyebrow="Built-In Esports Graphics Suite"
          title="Certificates & Result Studio"
          description="Generate branded official certificates (with the Sarvodaya College logo), Free Fire point tables, and BGMI 4v4 TDM winner posters directly in your browser — instant high-res PNG downloads."
          rightSlot={
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 bg-arena-orange px-5 py-3 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-carbon-950 transition-colors hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              Download PNG
            </button>
          }
        />
      )}

      {/* Studio Mode Tabs */}
      <div
        role="tablist"
        aria-label="Graphics Studio tools"
        className="grid grid-cols-1 sm:grid-cols-3 border border-white/12 bg-carbon-950 mb-8"
      >
        {[
          { id: "certificate" as const, label: "Certificate Maker", icon: Award },
          { id: "point-table" as const, label: "Free Fire Point Table", icon: Table2 },
          { id: "tdm-poster" as const, label: "BGMI TDM Poster", icon: Trophy },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-2.5 py-4 px-4 font-display text-xl font-bold uppercase tracking-[0.04em] border-b-2 transition-colors cursor-pointer ${active
                  ? "border-arena-orange bg-carbon-900 text-ink-primary"
                  : "border-transparent text-ink-muted hover:text-ink-secondary"
                }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-arena-orange" : ""}`} strokeWidth={1.85} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Live Controls */}
        <div className="lg:col-span-5 border border-white/12 bg-carbon-950 p-5 sm:p-6 space-y-4 cut-tr">
          {tab === "certificate" && (
            <>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
                  <Sparkles className="h-3.5 w-3.5" />
                  Certificate Details
                </div>
                <button
                  type="button"
                  onClick={() => setCertId(genCertId())}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-ink-secondary hover:text-arena-orange cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  New ID
                </button>
              </div>

              <div>
                <span className={labelCls}>Template Theme</span>
                <button
                  type="button"
                  onClick={() => setCertTheme("emerald-trophy")}
                  className={`mb-2 w-full border py-2.5 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] flex items-center justify-between cursor-pointer ${certTheme === "emerald-trophy"
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 font-semibold"
                      : "border-white/15 bg-carbon-900 text-ink-secondary hover:border-emerald-400/50"
                    }`}
                >
                  <span>Emerald Trophy (16:9 HD)</span>
                  <span className="text-[9px] text-emerald-300">NEW</span>
                </button>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "obsidian", label: "Obsidian Gold" },
                      { id: "crimson", label: "Crimson Edge" },
                      { id: "gold", label: "Golden Legacy" },
                      { id: "teal", label: "Elegant Teal" },
                      { id: "burgundy", label: "Burgundy" },
                      { id: "formal", label: "Ivory Crest" },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setCertTheme(th.id)}
                      className={`border py-2 font-mono text-[10px] uppercase cursor-pointer ${certTheme === th.id
                          ? "border-arena-orange bg-arena-orange/15 text-ink-primary font-semibold"
                          : "border-white/12 bg-carbon-900 text-ink-secondary hover:border-white/25"
                        }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="cert-award" className={labelCls}>
                  Award Title
                </label>
                <select
                  id="cert-award"
                  value={certAward}
                  onChange={(e) => {
                    const nextAward = e.target.value;
                    const wasMgmt = isManagementAward(certAward);
                    const nextMgmt = isManagementAward(nextAward);
                    setCertAward(nextAward);
                    if (nextMgmt && !wasMgmt) {
                      setCertGame("Tournament Management (BGMI & Free Fire)");
                      if (certSquad === "Team Jigar") setCertSquad("");
                    } else if (!nextMgmt && wasMgmt && certGame.includes("Management")) {
                      setCertGame("Free Fire (Squad BR)");
                    }
                  }}
                  className={inputCls}
                >
                  {AWARD_PRESETS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cert-recipient" className={labelCls}>
                  {isManagementAward(certAward) ? "Student Name" : "Recipient / Player Name"}
                </label>
                <input
                  id="cert-recipient"
                  type="text"
                  value={certRecipient}
                  onChange={(e) => setCertRecipient(e.target.value)}
                  placeholder={isManagementAward(certAward) ? "Enter student full name" : "Enter player full name"}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cert-squad" className={labelCls}>
                    {isManagementAward(certAward) ? "Role / Committee (Optional)" : "Squad Name (Optional)"}
                  </label>
                  <input
                    id="cert-squad"
                    type="text"
                    value={certSquad}
                    onChange={(e) => setCertSquad(e.target.value)}
                    placeholder={isManagementAward(certAward) ? "e.g. Core Organising Team" : ""}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cert-game" className={labelCls}>
                    {isManagementAward(certAward) ? "Department / Scope" : "Game Title"}
                  </label>
                  <select
                    id="cert-game"
                    value={certGame}
                    onChange={(e) => setCertGame(e.target.value)}
                    className={inputCls}
                  >
                    <option value="Free Fire (Squad BR)">Free Fire (Squad BR)</option>
                    <option value="BGMI (4v4 TDM)">BGMI (4v4 TDM)</option>
                    <option value="Tournament Management (BGMI & Free Fire)">
                      Both Games (Management)
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cert-date" className={labelCls}>
                    Event Date
                  </label>
                  <input
                    id="cert-date"
                    type="text"
                    value={certDate}
                    onChange={(e) => setCertDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cert-id" className={labelCls}>
                    Certificate ID
                  </label>
                  <input
                    id="cert-id"
                    type="text"
                    value={certId}
                    onChange={(e) => setCertId(e.target.value)}
                    className={`${inputCls} font-mono uppercase`}
                  />
                </div>
              </div>
            </>
          )}

          {tab === "point-table" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
                  Point Table Controls (Free Fire)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => void syncFromLiveStandings()}
                    className="inline-flex items-center gap-1 border border-white/15 bg-carbon-900 px-2.5 py-1 font-mono text-[10px] uppercase text-ink-secondary hover:border-arena-orange hover:text-ink-primary disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? "Syncing..." : "Sync Live"}
                  </button>
                  {embedded && (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => void publishPointTableToSite()}
                      className="inline-flex items-center gap-1 bg-emerald-500 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-carbon-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                    >
                      <Globe className="h-3 w-3" />
                      {publishing ? "Publishing..." : "Publish to Site"}
                    </button>
                  )}
                </div>
              </div>

              {studioStatus && (
                <div
                  className={`border px-3 py-2 text-xs ${studioStatus.kind === "ok"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    }`}
                >
                  {studioStatus.msg}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="pt-heading" className={labelCls}>
                    Heading
                  </label>
                  <input
                    id="pt-heading"
                    type="text"
                    value={tableHeading}
                    onChange={(e) => setTableHeading(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="pt-stage" className={labelCls}>
                    Stage Label
                  </label>
                  <input
                    id="pt-stage"
                    type="text"
                    value={tableStage}
                    onChange={(e) => setTableStage(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="pt-matches" className={labelCls}>
                    Total Matches
                  </label>
                  <NumericInput
                    id="pt-matches"
                    min={0}
                    max={99}
                    integer
                    value={tableMatchCount}
                    onValueChange={setTableMatchCount}
                    className={`${inputCls} font-mono text-center`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "blue", label: "Blue Studio" },
                    { id: "white", label: "White Studio" },
                    { id: "carbon", label: "Carbon" },
                    { id: "crimson", label: "Crimson" },
                    { id: "royal", label: "Royal Purple" },
                    { id: "amber", label: "Amber Gold" },
                  ] as const
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setTableTheme(th.id)}
                    className={`border py-2 font-mono text-[10px] uppercase cursor-pointer ${tableTheme === th.id
                        ? "border-arena-orange bg-arena-orange/15 text-ink-primary font-semibold"
                        : "border-white/12 bg-carbon-900 text-ink-secondary"
                      }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>

              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                {tableRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-12 gap-1.5 items-center border border-white/10 bg-carbon-900/60 p-2"
                  >
                    <input
                      type="text"
                      aria-label="Team name"
                      value={row.squadName}
                      onChange={(e) =>
                        setTableRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, squadName: e.target.value } : r))
                        )
                      }
                      className="col-span-4 border border-white/10 bg-carbon-950 px-2 py-1 text-xs text-ink-primary"
                    />
                    <NumericInput
                      min={0}
                      max={99}
                      integer
                      ariaLabel="Matches played"
                      title="Matches (M)"
                      value={row.matches}
                      onValueChange={(val) =>
                        setTableRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, matches: val } : r))
                        )
                      }
                      className="col-span-1 border border-white/10 bg-carbon-950 px-1 py-1 text-xs font-mono text-ink-primary text-center"
                    />
                    <NumericInput
                      min={0}
                      max={999}
                      integer={false}
                      ariaLabel="Placement Points"
                      title="Placement Pts (PP)"
                      value={row.placePts}
                      onValueChange={(val) =>
                        setTableRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, placePts: val } : r))
                        )
                      }
                      className="col-span-2 border border-white/10 bg-carbon-950 px-1.5 py-1 text-xs font-mono text-ink-primary text-center"
                    />
                    <NumericInput
                      min={0}
                      max={999}
                      integer={false}
                      ariaLabel="Kill Points"
                      title="Kill Pts (KP)"
                      value={row.kills}
                      onValueChange={(val) =>
                        setTableRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, kills: val } : r))
                        )
                      }
                      className="col-span-2 border border-white/10 bg-carbon-950 px-1.5 py-1 text-xs font-mono text-ink-primary text-center"
                    />
                    <NumericInput
                      min={0}
                      max={99}
                      integer
                      ariaLabel="Booyahs"
                      title="Booyahs (B)"
                      value={row.wins}
                      onValueChange={(val) =>
                        setTableRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, wins: val } : r))
                        )
                      }
                      className="col-span-2 border border-white/10 bg-carbon-950 px-1.5 py-1 text-xs font-mono text-ink-primary text-center"
                    />
                    <button
                      type="button"
                      aria-label="Remove row"
                      onClick={() => setTableRows((prev) => prev.filter((r) => r.id !== row.id))}
                      className="col-span-1 flex justify-center text-ink-muted hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-ink-muted">
                <span>Cols: Team · M · PP · KP · B</span>
                <button
                  type="button"
                  onClick={() =>
                    setTableRows((prev) => [
                      ...prev,
                      {
                        id: `r-${Date.now()}`,
                        squadName: `Squad ${prev.length + 1}`,
                        matches: 1,
                        wins: 0,
                        placePts: 0,
                        kills: 0,
                        penalties: 0,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 border border-white/15 px-2.5 py-1 text-ink-primary hover:border-arena-orange cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-arena-orange" />
                  Add Row
                </button>
              </div>
            </>
          )}

          {tab === "tdm-poster" && (
            <>
              <div className="border-b border-white/10 pb-3 font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
                BGMI 4v4 TDM Poster (No BR Scoring)
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "winner", label: "Winner Poster" },
                    { id: "versus", label: "VS Match Card" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTdmMode(m.id)}
                    className={`border py-2 font-mono text-[10px] uppercase cursor-pointer ${tdmMode === m.id
                        ? "border-arena-orange bg-arena-orange/15 text-ink-primary font-semibold"
                        : "border-white/12 bg-carbon-900 text-ink-secondary"
                      }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="tdm-stage" className={labelCls}>
                  Stage / Round
                </label>
                <input
                  id="tdm-stage"
                  type="text"
                  value={tdmStage}
                  onChange={(e) => setTdmStage(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="tdm-a" className={labelCls}>
                    Team A {tdmMode === "winner" ? "(Winner)" : ""}
                  </label>
                  <input
                    id="tdm-a"
                    type="text"
                    value={tdmTeamA}
                    onChange={(e) => setTdmTeamA(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="tdm-sa" className={labelCls}>
                    Kills
                  </label>
                  <input
                    id="tdm-sa"
                    type="number"
                    min={0}
                    value={tdmScoreA}
                    onChange={(e) => setTdmScoreA(Number(e.target.value) || 0)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="tdm-b" className={labelCls}>
                    Team B (Opponent)
                  </label>
                  <input
                    id="tdm-b"
                    type="text"
                    value={tdmTeamB}
                    onChange={(e) => setTdmTeamB(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="tdm-sb" className={labelCls}>
                    Kills
                  </label>
                  <input
                    id="tdm-sb"
                    type="number"
                    min={0}
                    value={tdmScoreB}
                    onChange={(e) => setTdmScoreB(Number(e.target.value) || 0)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tdm-mvp" className={labelCls}>
                  MVP IGN (Optional)
                </label>
                <input
                  id="tdm-mvp"
                  type="text"
                  value={tdmMvp}
                  onChange={(e) => setTdmMvp(e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            {tab === "point-table" && embedded && (
              <button
                type="button"
                disabled={publishing}
                onClick={() => void publishPointTableToSite()}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-500 px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-emerald-400 disabled:opacity-60 cut-btn-sm cursor-pointer"
              >
                <Globe className="h-4 w-4" strokeWidth={2} />
                {publishing ? "Publishing..." : "Publish on Site"}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-arena-orange px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              Download PNG
            </button>
          </div>
        </div>

        {/* RIGHT: Live High-Res Canvas Preview */}
        <div className="lg:col-span-7 border border-white/12 bg-carbon-950 p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-muted">
              Live Preview · Includes Official SEN Sarvodaya Logo
            </span>
            <span className="font-mono text-[10px] uppercase text-emerald-400">
              {tab === "certificate"
                ? certTheme === "emerald-trophy"
                  ? "1920 × 1080 PNG"
                  : "1920 × 1357 PNG"
                : tab === "point-table"
                  ? "1600 × 1080 PNG"
                  : "1440 × 1440 PNG"}
            </span>
          </div>

          <div className="w-full overflow-hidden border border-white/10 bg-carbon-900">
            <canvas
              ref={certCanvasRef}
              className={tab === "certificate" ? "block w-full h-auto" : "hidden"}
            />
            <canvas
              ref={tableCanvasRef}
              className={tab === "point-table" ? "block w-full h-auto" : "hidden"}
            />
            <canvas
              ref={tdmCanvasRef}
              className={tab === "tdm-poster" ? "block w-full max-w-[540px] mx-auto h-auto" : "hidden"}
            />
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <section
      id="studio"
      className="relative bg-carbon-900 py-20 lg:py-28 border-b border-white/10"
    >
      {content}
    </section>
  );
}
