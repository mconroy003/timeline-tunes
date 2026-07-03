-- Supabase's performance advisor flags bare auth.uid() calls in RLS
-- policies: Postgres re-evaluates them per row instead of once per query.
-- Wrapping in (select auth.uid()) lets the planner treat it as a stable
-- subquery. Pure perf fix, no behavior change — see
-- https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select

alter policy "sessions_insert_own" on public.sessions
with check ((select auth.uid ()) = gm_user_id);

alter policy "sessions_update_own" on public.sessions
using ((select auth.uid ()) = gm_user_id)
with check ((select auth.uid ()) = gm_user_id);

alter policy "teams_insert_gm_only" on public.teams
with check (
  exists (
    select 1 from public.sessions s
    where s.id = teams.session_id and s.gm_user_id = (select auth.uid ())
  )
);

alter policy "teams_update_gm_only" on public.teams
using (
  exists (
    select 1 from public.sessions s
    where s.id = teams.session_id and s.gm_user_id = (select auth.uid ())
  )
)
with check (
  exists (
    select 1 from public.sessions s
    where s.id = teams.session_id and s.gm_user_id = (select auth.uid ())
  )
);

alter policy "song_library_select_gms_only" on public.song_library
using (
  exists (
    select 1 from public.sessions s
    where s.gm_user_id = (select auth.uid ())
  )
);

alter policy "gm_song_plays_select_own" on public.gm_song_plays
using ((select auth.uid ()) = gm_user_id);

alter policy "gm_song_plays_insert_own" on public.gm_song_plays
with check ((select auth.uid ()) = gm_user_id);

alter policy "gm_song_plays_update_own" on public.gm_song_plays
using ((select auth.uid ()) = gm_user_id)
with check ((select auth.uid ()) = gm_user_id);

alter policy "round_history_insert_gm_only" on public.round_history
with check (
  exists (
    select 1 from public.sessions s
    where s.id = round_history.session_id and s.gm_user_id = (select auth.uid ())
  )
);
