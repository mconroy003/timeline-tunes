-- Playtest round 2: lets a GM correct a bad song_library entry (title,
-- artist, release_date) directly from the app, and flag one as bad so it
-- stops being drawn until it's manually reviewed and fixed.
--
-- This is a real change to the trust model documented in docs/PLAN.md §4
-- ("No insert/update/delete policy... the app itself never writes here") —
-- any GM can now write to the shared catalog, mirroring the existing
-- any-GM-can-read policy shape.

alter table public.song_library add column for_review boolean not null default false;

create policy "song_library_update_gms_only" on public.song_library
  for update to authenticated
  using (
    exists (
      select 1 from public.sessions s
      where s.gm_user_id = auth.uid ()
    )
  )
  with check (
    exists (
      select 1 from public.sessions s
      where s.gm_user_id = auth.uid ()
    )
  );
