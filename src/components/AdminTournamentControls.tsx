"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  Plus,
  Trash2,
  Megaphone,
  KeyRound,
  Trophy,
  Crosshair,
  Flame,
  Users,
} from "lucide-react";
import { type GameId, type LeaderboardEntryInput } from "@/config/event";
import { type TournamentState, type AnnouncementLevel } from "@/lib/tournament-state";

interface AdminTournamentControlsProps {
  mode: "leaderboard" | "controls";
  pin: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

interface EditableRow {
  id: string;
  squadName: string;
  tag: string;
  placementsText: string;
  eliminations: number;
  penalties: number;
}

function toEditable(entries: LeaderboardEntryInput[]): EditableRow[] {
  return entries.map((e) => ({
    id: e.id,
    squadName: e.squadName,
    tag: e.tag || "",
    placementsText: e.placements.join(", "),
    eliminations: e.eliminations,
    penalties: e.penalties,
  }));
}

function fromEditable(rows: EditableRow[]): LeaderboardEntryInput[] {
  return rows
    .filter((r) => r.squadName.trim().length > 0)
    .map((r) => {
      const placements = r.placementsText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      return {
        id: r.id,
        squadName: r.squadName.trim(),
        tag: r.tag.trim().toUpperCase() || undefined,
        matchesPlayed: placements.length,
        placements,
        eliminations: Math.max(0, Math.floor(Number(r.eliminations) || 0)),
        penalties: Math.max(0, Math.floor(Number(r.penalties) || 0)),
      };
    });
}

export function AdminTournamentControls({
  mode,
  pin,
  onNotice,
  onError,
}: AdminTournamentControlsProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Controls state
  const [annEnabled, setAnnEnabled] = useState(false);
  const [annMessage, setAnnMessage] = useState("");
  const [annLevel, setAnnLevel] = useState<AnnouncementLevel>("info");
  const [bgmiEntryMode, setBgmiEntryMode] = useState<"individual" | "squad">("individual");

  const [bgmiRoom, setBgmiRoom] = useState({
    matchLabel: "BGMI Match Lobby",
    map: "Erangel",
    roomId: "",
    password: "",
    note: "",
    published: false,
  });
  const [ffRoom, setFfRoom] = useState({
    matchLabel: "Free Fire Match Lobby",
    map: "Bermuda",
    roomId: "",
    password: "",
    note: "",
    published: false,
  });

  // Leaderboard editor state
  const [lbGame, setLbGame] = useState<GameId>("bgmi");
  const [lbRows, setLbRows] = useState<Record<GameId, EditableRow[]>>({
    bgmi: [],
    freefire: [],
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/tournament-state", {
          headers: { "x-admin-pin": pin },
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          if (active) onError(json?.error || "Could not load tournament controls.");
          return;
        }
        const s = json.state as TournamentState;
        if (active && s) {
          setAnnEnabled(s.announcement.enabled);
          setAnnMessage(s.announcement.message);
          setAnnLevel(s.announcement.level);
          setBgmiEntryMode(s.bgmiEntryMode);
          setBgmiRoom({
            matchLabel: s.rooms.bgmi.matchLabel,
            map: s.rooms.bgmi.map,
            roomId: s.rooms.bgmi.roomId,
            password: s.rooms.bgmi.password,
            note: s.rooms.bgmi.note,
            published: s.rooms.bgmi.published,
          });
          setFfRoom({
            matchLabel: s.rooms.freefire.matchLabel,
            map: s.rooms.freefire.map,
            roomId: s.rooms.freefire.roomId,
            password: s.rooms.freefire.password,
            note: s.rooms.freefire.note,
            published: s.rooms.freefire.published,
          });
          setLbRows({
            bgmi: toEditable(s.leaderboard.entries.bgmi),
            freefire: toEditable(s.leaderboard.entries.freefire),
          });
        }
      } catch {
        if (active) onError("Network error while loading tournament state.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  const savePayload = async (payload: Record<string, unknown>, successMsg: string) => {
    setSaving(true);
    onError("");
    onNotice("");
    try {
      const res = await fetch("/api/tournament-state", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": pin,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        onError(json?.error || "Failed to save changes.");
        return;
      }
      onNotice(successMsg);
    } catch {
      onError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full border border-white/15 bg-carbon-950 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-arena-orange focus:outline-none";

  if (loading) {
    return (
      <div className="border border-white/12 bg-carbon-900 p-10 text-center font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
        Loading live tournament controls...
      </div>
    );
  }

  if (mode === "leaderboard") {
    const activeRows = lbRows[lbGame];

    const addRow = () => {
      setLbRows((prev) => ({
        ...prev,
        [lbGame]: [
          ...prev[lbGame],
          {
            id: `${lbGame}-${Date.now()}`,
            squadName: "",
            tag: "",
            placementsText: "",
            eliminations: 0,
            penalties: 0,
          },
        ],
      }));
    };

    const updateRow = (
      id: string,
      field: keyof EditableRow,
      val: string | number
    ) => {
      setLbRows((prev) => ({
        ...prev,
        [lbGame]: prev[lbGame].map((r) =>
          r.id === id ? { ...r, [field]: val } : r
        ),
      }));
    };

    const removeRow = (id: string) => {
      setLbRows((prev) => ({
        ...prev,
        [lbGame]: prev[lbGame].filter((r) => r.id !== id),
      }));
    };

    return (
      <div className="border border-white/12 bg-carbon-900 p-6 space-y-5 cut-tr">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-arena-orange">
              <Trophy className="h-4 w-4" />
              Live Public Scoreboard Editor
            </div>
            <p className="mt-1 text-xs text-ink-secondary">
              Enter finishing positions separated by commas (e.g.{" "}
              <code className="font-mono text-ink-primary">1, 4, 2</code>). Total points and rankings calculate automatically on the main website.
            </p>
          </div>

          <div className="inline-flex border border-white/15 bg-carbon-950 p-1">
            {(["bgmi", "freefire"] as GameId[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setLbGame(g)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[11px] uppercase cursor-pointer ${
                  lbGame === g
                    ? "bg-arena-orange text-carbon-950 font-semibold"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {g === "bgmi" ? <Crosshair className="h-3.5 w-3.5" /> : <Flame className="h-3.5 w-3.5" />}
                {g === "bgmi" ? "BGMI" : "Free Fire"}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {activeRows.length === 0 ? (
            <div className="border border-dashed border-white/15 bg-carbon-950 p-8 text-center text-sm text-ink-muted">
              No {lbGame === "bgmi" ? "BGMI" : "Free Fire"} entries published yet. Click &ldquo;Add Row&rdquo; after verified matches finish.
            </div>
          ) : (
            activeRows.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center border border-white/10 bg-carbon-950 p-3"
              >
                <div className="md:col-span-3">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Row {idx + 1} Squad / Player
                  </label>
                  <input
                    type="text"
                    placeholder="Squad or player name"
                    value={row.squadName}
                    onChange={(e) => updateRow(row.id, "squadName", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Tag
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="TAG"
                    value={row.tag}
                    onChange={(e) => updateRow(row.id, "tag", e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono uppercase`}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Placements (e.g. 1, 3, 5)
                  </label>
                  <input
                    type="text"
                    placeholder="1, 4"
                    value={row.placementsText}
                    onChange={(e) => updateRow(row.id, "placementsText", e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Eliminations
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={row.eliminations}
                    onChange={(e) =>
                      updateRow(row.id, "eliminations", Number(e.target.value))
                    }
                    className={`${inputCls} font-mono tabular`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-mono text-[9.5px] uppercase text-ink-muted mb-1">
                    Penalties
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={row.penalties}
                    onChange={(e) =>
                      updateRow(row.id, "penalties", Number(e.target.value))
                    }
                    className={`${inputCls} font-mono tabular`}
                  />
                </div>
                <div className="md:col-span-1 flex md:justify-end pt-4">
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    aria-label="Remove row"
                    className="border border-white/15 p-2 text-ink-muted hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 border border-white/20 bg-carbon-950 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] hover:border-arena-orange cursor-pointer"
          >
            <Plus className="h-4 w-4 text-arena-orange" />
            Add Squad / Player Row
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              savePayload(
                {
                  leaderboard: {
                    entries: {
                      bgmi: fromEditable(lbRows.bgmi),
                      freefire: fromEditable(lbRows.freefire),
                    },
                  },
                },
                "Live leaderboard updated! Public scoreboard now reflects the latest standings."
              )
            }
            className="inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Publishing..." : "Publish Live Standings"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live Announcement Banner Control */}
      <div className="border border-white/12 bg-carbon-900 p-6 space-y-4 cut-tr">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange">
            <Megaphone className="h-4 w-4" />
            Live Announcement Banner
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-mono uppercase cursor-pointer">
            <input
              type="checkbox"
              checked={annEnabled}
              onChange={(e) => setAnnEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#FF5A1F]"
            />
            Show on public website
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-3">
            <input
              type="text"
              placeholder="e.g. Check-in Gate 2 is now open · BGMI Lobby 1 starts at 10:30 AM IST"
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              className={inputCls}
            />
          </div>
          <select
            aria-label="Announcement level"
            value={annLevel}
            onChange={(e) => setAnnLevel(e.target.value as AnnouncementLevel)}
            className={`${inputCls} font-mono uppercase`}
          >
            <option value="info">Info Notice</option>
            <option value="live">Live Alert</option>
            <option value="urgent">Urgent Alert</option>
          </select>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            savePayload(
              {
                announcement: {
                  enabled: annEnabled,
                  message: annMessage,
                  level: annLevel,
                },
              },
              annEnabled ? "Live announcement banner published." : "Announcement banner hidden."
            )
          }
          className="inline-flex items-center gap-2 bg-arena-orange px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Save Announcement
        </button>
      </div>

      {/* BGMI Registration Mode Switch */}
      <div className="border border-white/12 bg-carbon-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange">
            <Users className="h-4 w-4" />
            BGMI Registration Format
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            Switch BGMI registration between Individual Student Entry and 4-Player Squad Roster anytime. Free Fire always uses 4-Player Squad.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["individual", "squad"] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={saving}
              onClick={() => {
                setBgmiEntryMode(m);
                void savePayload(
                  { bgmiEntryMode: m },
                  `BGMI registration switched to ${m === "squad" ? "4-Player Squad" : "Individual Student"} mode.`
                );
              }}
              className={`px-4 py-2 font-mono text-[11px] font-semibold uppercase border cursor-pointer ${
                bgmiEntryMode === m
                  ? "border-arena-orange bg-arena-orange text-carbon-950"
                  : "border-white/15 bg-carbon-950 text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {m === "individual" ? "Individual" : "4-Player Squad"}
            </button>
          ))}
        </div>
      </div>

      {/* Room ID & Password Broadcast Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {(
          [
            { key: "bgmi" as GameId, title: "BGMI Room Credentials", state: bgmiRoom, setter: setBgmiRoom },
            { key: "freefire" as GameId, title: "Free Fire Room Credentials", state: ffRoom, setter: setFfRoom },
          ] as const
        ).map(({ key, title, state, setter }) => (
          <div
            key={key}
            className="border border-white/12 bg-carbon-900 p-6 space-y-4 cut-tr"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-arena-orange">
                <KeyRound className="h-4 w-4" />
                {title}
              </div>
              <label className="inline-flex items-center gap-2 text-[11px] font-mono uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.published}
                  onChange={(e) => setter({ ...state, published: e.target.checked })}
                  className="h-4 w-4 accent-[#FF5A1F]"
                />
                Visible to Checked-In
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Match Label"
                value={state.matchLabel}
                onChange={(e) => setter({ ...state, matchLabel: e.target.value })}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Map (e.g. Erangel / Bermuda)"
                value={state.map}
                onChange={(e) => setter({ ...state, map: e.target.value })}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Custom Room ID"
                value={state.roomId}
                onChange={(e) => setter({ ...state, roomId: e.target.value })}
                className={`${inputCls} font-mono`}
              />
              <input
                type="text"
                placeholder="Room Password"
                value={state.password}
                onChange={(e) => setter({ ...state, password: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>

            <input
              type="text"
              placeholder="Optional briefing note (e.g. Join 10 mins before lock)"
              value={state.note}
              onChange={(e) => setter({ ...state, note: e.target.value })}
              className={inputCls}
            />

            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePayload(
                  { rooms: { [key]: state } },
                  `${key === "bgmi" ? "BGMI" : "Free Fire"} room credentials saved${state.published ? " and published to checked-in players" : " (hidden)"}.`
                )
              }
              className="inline-flex items-center gap-2 bg-arena-orange px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save {key === "bgmi" ? "BGMI" : "Free Fire"} Room
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
