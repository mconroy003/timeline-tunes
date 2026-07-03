-- Timeline Tunes — initial schema, per docs/PLAN.md §4.
--
-- One deliberate deviation from the plan's shorthand: `teams.timeline` is a
-- single `jsonb` column holding a JSON array, not a Postgres `jsonb[]` array
-- type. We only ever read/write the whole array as one unit (never index
-- into it at the SQL level), and a plain jsonb array maps directly onto a
-- JS array through supabase-js with no extra parsing — `jsonb[]` buys us
-- nothing here and is more awkward to work with from the client.

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  gm_user_id uuid not null references auth.users (id),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'ended')),
  target_score int not null default 10,
  current_team_id uuid,
  winner_team_id uuid,
  current_round jsonb,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  name text not null,
  timeline jsonb not null default '[]'::jsonb,
  tokens int not null default 0,
  turn_order int not null default 0
);

-- Circular reference (sessions -> teams -> sessions), added after both exist.
alter table public.sessions
  add constraint sessions_current_team_id_fkey foreign key (current_team_id) references public.teams (id),
  add constraint sessions_winner_team_id_fkey foreign key (winner_team_id) references public.teams (id);

create table public.song_library (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null,
  release_date date not null,
  preview_url text not null,
  tags text[] not null default '{}'
);

create table public.gm_song_plays (
  id uuid primary key default gen_random_uuid(),
  gm_user_id uuid not null references auth.users (id),
  song_id uuid not null references public.song_library (id) on delete cascade,
  times_played int not null default 0,
  last_played_at timestamptz,
  unique (gm_user_id, song_id)
);

create table public.round_history (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  event_type text not null check (event_type in ('placement', 'token_guess', 'trade', 'edit')),
  song_id uuid references public.song_library (id),
  correct boolean,
  release_date_override date,
  created_at timestamptz not null default now()
);

create index teams_session_id_idx on public.teams (session_id);
create index round_history_session_id_idx on public.round_history (session_id);
create index gm_song_plays_gm_user_id_idx on public.gm_song_plays (gm_user_id);

-- Needed for §9 step 5 (Realtime sync) — enabling now is harmless and saves
-- a step later. teams and sessions are the two tables player boards watch.
alter publication supabase_realtime add table public.sessions;
alter publication supabase_realtime add table public.teams;

-- Row Level Security — this is what actually enforces "only the GM writes"
-- (§4), not just app-level convention.

alter table public.sessions enable row level security;
alter table public.teams enable row level security;
alter table public.song_library enable row level security;
alter table public.gm_song_plays enable row level security;
alter table public.round_history enable row level security;

-- sessions: anyone signed in (including anonymous players) can read; only
-- the GM who owns the row can create/update it.
create policy "sessions_select_any_authenticated" on public.sessions
  for select to authenticated using (true);

create policy "sessions_insert_own" on public.sessions
  for insert to authenticated with check (auth.uid () = gm_user_id);

create policy "sessions_update_own" on public.sessions
  for update to authenticated
  using (auth.uid () = gm_user_id)
  with check (auth.uid () = gm_user_id);

-- teams: anyone in the session can read the shared board; only the GM of
-- the parent session can create/update a team.
create policy "teams_select_any_authenticated" on public.teams
  for select to authenticated using (true);

create policy "teams_insert_gm_only" on public.teams
  for insert to authenticated with check (
    exists (
      select 1 from public.sessions s
      where s.id = teams.session_id and s.gm_user_id = auth.uid ()
    )
  );

create policy "teams_update_gm_only" on public.teams
  for update to authenticated
  using (
    exists (
      select 1 from public.sessions s
      where s.id = teams.session_id and s.gm_user_id = auth.uid ()
    )
  )
  with check (
    exists (
      select 1 from public.sessions s
      where s.id = teams.session_id and s.gm_user_id = auth.uid ()
    )
  );

-- song_library: readable only by a user who has GM'd at least one session
-- (i.e. `gm_user_id` on some sessions row) — regular player devices never
-- read this table directly. No insert/update/delete policy: the library is
-- loaded by the developer via the sourcing script using the service role
-- key, which bypasses RLS entirely — the app itself never writes here.
create policy "song_library_select_gms_only" on public.song_library
  for select to authenticated using (
    exists (
      select 1 from public.sessions s
      where s.gm_user_id = auth.uid ()
    )
  );

-- gm_song_plays: fully private per-GM — this is the isolation that makes
-- "recently played" personal rather than global (§6).
create policy "gm_song_plays_select_own" on public.gm_song_plays
  for select to authenticated using (auth.uid () = gm_user_id);

create policy "gm_song_plays_insert_own" on public.gm_song_plays
  for insert to authenticated with check (auth.uid () = gm_user_id);

create policy "gm_song_plays_update_own" on public.gm_song_plays
  for update to authenticated
  using (auth.uid () = gm_user_id)
  with check (auth.uid () = gm_user_id);

-- round_history: same visibility shape as teams — anyone in the session
-- reads it (powers the Who Won recap for all devices), only the GM writes.
create policy "round_history_select_any_authenticated" on public.round_history
  for select to authenticated using (true);

create policy "round_history_insert_gm_only" on public.round_history
  for insert to authenticated with check (
    exists (
      select 1 from public.sessions s
      where s.id = round_history.session_id and s.gm_user_id = auth.uid ()
    )
  );
