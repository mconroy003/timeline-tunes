-- 0009 let any GM update the shared song catalog. Anyone can become a GM by
-- signing in anonymously and creating a session, so in practice that let
-- anyone edit every song. Updates are now limited to an explicit allow-list.
--
-- Other GMs keep everything that affects their own game: a correction still
-- re-judges the round and fixes that team's board (useGmActions.ts). It just
-- no longer changes the catalog row that everyone else draws from.

create table public.catalog_editors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.catalog_editors enable row level security;

-- Editors are added by the developer in the SQL editor:
--   insert into public.catalog_editors (user_id) values ('<auth user id>');
-- There is deliberately no insert/update/delete policy, and the API roles
-- lose those grants too, so nobody can add themselves.
revoke all on public.catalog_editors from anon, authenticated;
grant select on public.catalog_editors to authenticated;

-- The policy below runs as the calling user, so they need to see their own row.
create policy "catalog_editors_select_own" on public.catalog_editors
  for select to authenticated using ((select auth.uid ()) = user_id);

drop policy "song_library_update_gms_only" on public.song_library;

create policy "song_library_update_editors_only" on public.song_library
  for update to authenticated
  using (
    exists (
      select 1 from public.catalog_editors e
      where e.user_id = (select auth.uid ())
    )
  )
  with check (
    exists (
      select 1 from public.catalog_editors e
      where e.user_id = (select auth.uid ())
    )
  );
