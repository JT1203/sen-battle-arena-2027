"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ImagePlus,
  Sparkles,
  X,
  Search,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowDownToLine,
  Users,
} from "lucide-react";
import {
  normalizeForMatch,
  normalizeUid,
  type MatchedTeamResult,
  type RegisteredTeamRoster,
  type UnmatchedPlayerResult,
} from "@/lib/roster-match";

export interface DetectedTeamApply {
  squadName: string;
  place: number | null;
  kills: number;
}

interface MatchScreenshotImporterProps {
  pin: string;
  rosters: RegisteredTeamRoster[];
  onApplyDetected: (teams: DetectedTeamApply[]) => void;
  onFocusTeam: (squadName: string) => void;
}

interface PreviewFile {
  id: string;
  file: File;
  url: string;
}

export function MatchScreenshotImporter({
  pin,
  rosters,
  onApplyDetected,
  onFocusTeam,
}: MatchScreenshotImporterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<PreviewFile[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<{ msg: string; missingKey?: boolean } | null>(null);
  const [matchedTeams, setMatchedTeams] = useState<MatchedTeamResult[] | null>(null);
  const [unmatchedPlayers, setUnmatchedPlayers] = useState<UnmatchedPlayerResult[]>([]);
  const [detectedRowCount, setDetectedRowCount] = useState<number>(0);
  const [appliedMsg, setAppliedMsg] = useState<string>("");
  const [lookupQuery, setLookupQuery] = useState("");
  const [showLookup, setShowLookup] = useState(false);

  const addFiles = (incoming: FileList | File[]) => {
    setScanError(null);
    setAppliedMsg("");
    const arr = Array.from(incoming).filter((f) =>
      ["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(f.type.toLowerCase())
    );
    if (arr.length === 0) {
      setScanError({ msg: "Please select PNG, JPG, or WebP screenshot images." });
      return;
    }
    setFiles((prev) => {
      const remaining = Math.max(0, 6 - prev.length);
      const next = arr.slice(0, remaining).map((file, i) => ({
        id: `${Date.now()}-${i}-${file.name}`,
        file,
        url: URL.createObjectURL(file),
      }));
      return [...prev, ...next];
    });
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((f) => f.id !== id);
    });
  };

  const clearAll = () => {
    files.forEach((f) => URL.revokeObjectURL(f.url));
    setFiles([]);
    setMatchedTeams(null);
    setUnmatchedPlayers([]);
    setDetectedRowCount(0);
    setScanError(null);
    setAppliedMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleScan = async () => {
    if (files.length === 0) {
      setScanError({ msg: "Upload at least one match result screenshot first." });
      return;
    }
    setScanning(true);
    setScanError(null);
    setAppliedMsg("");
    try {
      const fd = new FormData();
      files.forEach((item) => fd.append("images", item.file));
      const res = await fetch("/api/extract-match-results", {
        method: "POST",
        headers: { "x-admin-pin": pin },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setScanError({
          msg: json?.error || "Could not analyze screenshot.",
          missingKey: json?.code === "MISSING_API_KEY",
        });
        if (json?.code === "MISSING_API_KEY") {
          setShowLookup(true);
        }
        return;
      }
      setMatchedTeams(Array.isArray(json.teams) ? json.teams : []);
      setUnmatchedPlayers(Array.isArray(json.unmatchedPlayers) ? json.unmatchedPlayers : []);
      setDetectedRowCount(Number(json.detectedRowCount) || 0);
    } catch {
      setScanError({ msg: "Network error while analyzing screenshot." });
    } finally {
      setScanning(false);
    }
  };

  const assignUnmatchedToTeam = (unmatchedIdx: number, targetSquadName: string) => {
    if (!targetSquadName || !matchedTeams) return;
    const player = unmatchedPlayers[unmatchedIdx];
    if (!player) return;

    const targetRoster = rosters.find((r) => r.squadName === targetSquadName);
    setMatchedTeams((prev) => {
      const list = prev ? [...prev] : [];
      const existingIdx = list.findIndex(
        (t) => t.squadName.toLowerCase() === targetSquadName.toLowerCase()
      );
      if (existingIdx >= 0) {
        const existing = list[existingIdx];
        const nextPlace =
          existing.place !== null && player.place !== null
            ? Math.min(existing.place, player.place)
            : existing.place ?? player.place;
        list[existingIdx] = {
          ...existing,
          place: nextPlace,
          kills: existing.kills + player.kills,
          matchedPlayers: [
            ...existing.matchedPlayers,
            {
              rawName: player.rawName,
              rawUid: player.rawUid,
              kills: player.kills,
              place: player.place,
              matchedBy: "visual-hint",
              matchedLabel: "Manual",
              confidence: "high",
            },
          ],
        };
      } else {
        list.push({
          ticketId: targetRoster?.ticketId ?? `manual-${targetSquadName}`,
          squadName: targetSquadName,
          tag: targetRoster?.tag,
          place: player.place,
          kills: player.kills,
          confidence: "high",
          matchedPlayers: [
            {
              rawName: player.rawName,
              rawUid: player.rawUid,
              kills: player.kills,
              place: player.place,
              matchedBy: "visual-hint",
              matchedLabel: "Manual",
              confidence: "high",
            },
          ],
        });
      }
      return list.sort((a, b) => (a.place ?? 999) - (b.place ?? 999));
    });
    setUnmatchedPlayers((prev) => prev.filter((_, i) => i !== unmatchedIdx));
  };

  const handleApply = () => {
    if (!matchedTeams || matchedTeams.length === 0) return;
    onApplyDetected(
      matchedTeams.map((t) => ({
        squadName: t.squadName,
        place: t.place,
        kills: t.kills,
      }))
    );
    setAppliedMsg(
      `Applied ${matchedTeams.length} matched ${matchedTeams.length === 1 ? "team" : "teams"} to the match slots below. Review Place/Kills and click Save Match.`
    );
  };

  const lookupResults = useMemo(() => {
    const qRaw = lookupQuery.trim().toLowerCase();
    if (!qRaw) return [];
    const qNorm = normalizeForMatch(lookupQuery);
    const qUid = normalizeUid(lookupQuery);

    return rosters
      .map((r) => {
        const squadMatch =
          r.squadName.toLowerCase().includes(qRaw) ||
          (qNorm.length >= 2 && normalizeForMatch(r.squadName).includes(qNorm));
        const matchedPlayers = r.players.filter((p) => {
          const ignHit =
            p.ign.toLowerCase().includes(qRaw) ||
            (qNorm.length >= 2 && normalizeForMatch(p.ign).includes(qNorm));
          const nameHit =
            p.fullName.toLowerCase().includes(qRaw) ||
            (qNorm.length >= 2 && normalizeForMatch(p.fullName).includes(qNorm));
          const uidHit = qUid.length >= 3 && normalizeUid(p.uid).includes(qUid);
          return ignHit || nameHit || uidHit;
        });
        if (!squadMatch && matchedPlayers.length === 0) return null;
        return { roster: r, matchedPlayers };
      })
      .filter((x): x is { roster: RegisteredTeamRoster; matchedPlayers: RegisteredTeamRoster["players"] } => x !== null)
      .slice(0, 8);
  }, [lookupQuery, rosters]);

  return (
    <div className="space-y-3 border border-arena-orange/30 bg-carbon-950/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-arena-orange">
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Detect Points from Match Screenshot
          </div>
          <p className="mt-0.5 text-[11px] text-ink-secondary">
            Upload Free Fire result screenshot(s). AI reads player IGNs/UIDs &amp; kills, then maps points to each registered <strong className="text-ink-primary">Main Team</strong> automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowLookup((v) => !v)}
          className="inline-flex items-center gap-1.5 border border-white/15 bg-carbon-900 px-3 py-1.5 font-mono text-[10px] uppercase text-ink-secondary hover:border-arena-orange hover:text-ink-primary cursor-pointer"
        >
          <Search className="h-3 w-3 text-arena-orange" />
          {showLookup ? "Hide Player Lookup" : "Find Team by Player / UID"}
        </button>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
        }}
        className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-white/20 bg-carbon-900/60 px-4 py-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
          }}
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950 px-3 py-2 font-mono text-[10.5px] font-semibold uppercase text-ink-primary hover:border-arena-orange cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-arena-orange" />
            {files.length > 0 ? "Add More Screenshots" : "Upload Screenshot(s)"}
          </button>
          <span className="text-[11px] text-ink-muted">
            PNG / JPG / WebP · up to 6 screenshots (for scrolling leaderboards)
          </span>
        </div>

        {files.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearAll}
              className="border border-white/15 px-2.5 py-2 font-mono text-[10px] uppercase text-ink-muted hover:text-ink-primary cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={() => void handleScan()}
              className="inline-flex items-center gap-1.5 bg-arena-orange px-4 py-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cursor-pointer"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Detecting...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Detect &amp; Match ({files.length})
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Thumbnail Strip */}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((item) => (
            <div
              key={item.id}
              className="relative h-16 w-24 overflow-hidden border border-white/15 bg-carbon-900"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={item.file.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                aria-label={`Remove ${item.file.name}`}
                onClick={() => removeFile(item.id)}
                className="absolute right-0.5 top-0.5 bg-black/80 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Error Banner */}
      {scanError && (
        <div className="flex items-start gap-2 border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{scanError.msg}</span>
        </div>
      )}

      {/* Applied Banner */}
      {appliedMsg && (
        <div className="flex items-center gap-2 border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{appliedMsg}</span>
        </div>
      )}

      {/* Detection Results Review Card */}
      {matchedTeams && (
        <div className="space-y-3 border border-white/12 bg-carbon-900 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="font-mono text-[10.5px] uppercase text-ink-secondary">
              Detected <strong className="text-ink-primary">{detectedRowCount}</strong> rows → Matched{" "}
              <strong className="text-emerald-400">{matchedTeams.length}</strong> main teams
              {unmatchedPlayers.length > 0 && (
                <>
                  {" "}· <strong className="text-amber-300">{unmatchedPlayers.length}</strong> unmatched
                </>
              )}
            </div>
            {matchedTeams.length > 0 && (
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 bg-emerald-500 px-3.5 py-1.5 font-mono text-[10.5px] font-bold uppercase text-carbon-950 hover:bg-emerald-400 cursor-pointer"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                Apply to Match Slots
              </button>
            )}
          </div>

          {matchedTeams.length === 0 ? (
            <div className="py-3 text-xs text-ink-muted">
              No registered teams were auto-matched from the screenshot. Try assigning unmatched rows below or uploading a clearer screenshot.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {matchedTeams.map((t) => (
                <div
                  key={t.ticketId}
                  className="border border-white/10 bg-carbon-950 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-arena-orange">
                        {t.place !== null ? `#${t.place}` : "Rank ?"}
                      </span>
                      <span className="text-sm font-semibold text-ink-primary truncate">
                        {t.squadName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          t.confidence === "high"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        {t.confidence === "high" ? "Exact" : "Check"}
                      </span>
                      <span className="font-mono text-xs font-bold text-ink-primary tabular">
                        {t.kills} K
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {t.matchedPlayers.map((p, i) => (
                      <span
                        key={`${p.rawName}-${i}`}
                        className="border border-white/10 bg-carbon-900 px-1.5 py-0.5 font-mono text-[9.5px] text-ink-secondary"
                        title={`Matched via ${p.matchedBy} (${p.matchedLabel})`}
                      >
                        {p.rawName}
                        {p.rawUid ? ` · ${p.rawUid}` : ""} · {p.kills}K
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {unmatchedPlayers.length > 0 && (
            <div className="space-y-1.5 border-t border-white/10 pt-2.5">
              <div className="font-mono text-[10px] uppercase text-amber-300">
                Unmatched Players — Assign to a Main Team:
              </div>
              {unmatchedPlayers.map((p, idx) => (
                <div
                  key={`${p.rawName}-${p.rawUid}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 text-xs"
                >
                  <div className="font-mono text-[11px] text-ink-primary">
                    {p.rawName}
                    {p.rawUid ? ` · UID ${p.rawUid}` : ""} ·{" "}
                    <span className="text-ink-secondary">
                      {p.place !== null ? `#${p.place}` : "Rank ?"} · {p.kills} Kills
                    </span>
                  </div>
                  <select
                    defaultValue=""
                    aria-label={`Assign ${p.rawName} to team`}
                    onChange={(e) => {
                      if (e.target.value) assignUnmatchedToTeam(idx, e.target.value);
                    }}
                    className="border border-white/20 bg-carbon-950 px-2 py-1 text-xs text-ink-primary focus:border-arena-orange focus:outline-none"
                  >
                    <option value="">Assign to team...</option>
                    {rosters.map((r) => (
                      <option key={r.ticketId} value={r.squadName}>
                        {r.squadName}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Offline / Instant Player -> Main Team Lookup */}
      {showLookup && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Search any player name, IGN, or UID to find their Main Team..."
              className="w-full border border-white/15 bg-carbon-900 pl-8 pr-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none"
            />
          </div>

          {lookupQuery.trim() && (
            lookupResults.length === 0 ? (
              <div className="text-xs text-ink-muted px-1">
                No registered player or UID matched &ldquo;{lookupQuery}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {lookupResults.map(({ roster, matchedPlayers }) => (
                  <div
                    key={roster.ticketId}
                    className="flex flex-col gap-1.5 border border-white/12 bg-carbon-900 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                        <Users className="h-3.5 w-3.5 text-arena-orange" />
                        <span>{roster.squadName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onFocusTeam(roster.squadName)}
                        className="border border-arena-orange/40 bg-arena-orange/10 px-2 py-0.5 font-mono text-[9.5px] uppercase text-arena-orange hover:bg-arena-orange hover:text-carbon-950 cursor-pointer"
                      >
                        Go to Slot
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(matchedPlayers.length > 0 ? matchedPlayers : roster.players).map((p, i) => (
                        <span
                          key={`${roster.ticketId}-${i}`}
                          className="border border-white/10 bg-carbon-950 px-1.5 py-0.5 font-mono text-[9.5px] text-ink-secondary"
                        >
                          {p.ign || p.fullName}
                          {p.uid ? ` (${p.uid})` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
