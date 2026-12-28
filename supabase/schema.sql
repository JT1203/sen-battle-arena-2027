-- SEN Battle Arena 2027 — Persistent Supabase Schema
-- Run in Supabase SQL Editor (Project: sen-battle-arena-2027, ap-south-1)
-- Access model: RLS enabled with zero anon/authenticated policies.
-- All reads/writes go strictly through Next.js server API routes using the server-side key.

CREATE TABLE IF NOT EXISTS public.registrations (
  ticket_id text PRIMARY KEY,
  verify_code text NOT NULL,
  game text NOT NULL CHECK (game IN ('bgmi', 'freefire')),
  entry_type text NOT NULL DEFAULT 'squad' CHECK (entry_type IN ('individual', 'squad')),
  created_at timestamptz NOT NULL DEFAULT now(),
  full_name text NOT NULL,
  college_id text NOT NULL DEFAULT '',
  phone text NOT NULL,
  email text NOT NULL DEFAULT '',
  ign text,
  uid text,
  squad_name text,
  squad_tag text,
  players jsonb,
  substitute jsonb,
  checked_in boolean NOT NULL DEFAULT false,
  checked_in_at timestamptz,
  email_log jsonb
);

CREATE INDEX IF NOT EXISTS idx_registrations_created_at
  ON public.registrations (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_phone
  ON public.registrations (phone);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_registrations_game_phone
  ON public.registrations (game, phone);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_registrations_game_squad
  ON public.registrations (game, lower(squad_name))
  WHERE squad_name IS NOT NULL AND squad_name <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uidx_registrations_game_college_id
  ON public.registrations (game, upper(college_id))
  WHERE college_id <> '';

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.registrations FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.tournament_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  announcement jsonb NOT NULL DEFAULT '{"enabled":false,"message":"","level":"info","updatedAt":null}'::jsonb,
  bgmi_entry_mode text NOT NULL DEFAULT 'squad' CHECK (bgmi_entry_mode IN ('individual', 'squad')),
  rooms jsonb NOT NULL DEFAULT '{}'::jsonb,
  freefire_scoring jsonb,
  freefire_matches jsonb NOT NULL DEFAULT '[]'::jsonb,
  leaderboard_last_updated_iso text,
  leaderboard_entries jsonb NOT NULL DEFAULT '{"bgmi":[],"freefire":[]}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tournament_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tournament_state FROM anon, authenticated;
