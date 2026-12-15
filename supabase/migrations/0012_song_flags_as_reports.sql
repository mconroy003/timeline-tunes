-- Flagging a song now reports it to the developer instead of hiding it. Any
-- GM can flag, the song stays in the draw, and no app user can change
-- song_library, so a flood of flags can't affect anyone's game.
--
-- Replaces the allow-list from 0011. Songs are fixed in the Supabase
-- dashboard, so there are no editors to manage.

create table public.song_flags (
  song_id uuid not null references public.song_library (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (song_id, user_id)
);

-- No policies and no grants: only the trigger below writes here, and only the
-- developer reads it.
alter table public.song_flags enable row level security;
revoke all on public.song_flags from anon, authenticated;

-- Lets GMs reach the row so the trigger can record their flag.
drop policy "song_library_update_editors_only" on public.song_library;
drop table public.catalog_editors;

create policy "song_library_flag_gms_only" on public.song_library
  for update to authenticated
  using (
    exists (select 1 from public.sessions s where s.gm_user_id = (select auth.uid ()))
  )
  with check (
    exists (select 1 from public.sessions s where s.gm_user_id = (select auth.uid ()))
  );

-- Installed apps flag a song with `update song_library set for_review = true`.
-- This turns that into a song_flags row and leaves the song itself alone.
create function public.handle_song_library_update () returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid ();
begin
  -- No user id means the dashboard or the service role, not an app user.
  if caller is null then
    -- Fixing a song's details clears its flags.
    if (new.title, new.artist, new.release_date, new.preview_url)
      is distinct from (old.title, old.artist, old.release_date, old.preview_url) then
      delete from public.song_flags f where f.song_id = old.id;
    end if;
    return new;
  end if;

  if new.for_review and not old.for_review then
    insert into public.song_flags (song_id, user_id) values (old.id, caller)
    on conflict (song_id, user_id) do nothing;
  end if;

  -- Returning null skips the update, so an app user never changes a song.
  return null;
end;
$$;

revoke execute on function public.handle_song_library_update () from public, anon, authenticated;

create trigger handle_song_library_update
  before update on public.song_library
  for each row execute function public.handle_song_library_update ();

-- The developer's to-do list: open `flagged_songs` in the dashboard.
create view public.flagged_songs with (security_invoker = true) as
select
  l.id,
  l.title,
  l.artist,
  l.release_date,
  count(*) as flag_count,
  max(f.created_at) as last_flagged_at
from public.song_flags f
join public.song_library l on l.id = f.song_id
group by l.id
order by count(*) desc, max(f.created_at) desc;

revoke all on public.flagged_songs from anon, authenticated;
