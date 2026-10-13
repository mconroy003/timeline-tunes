-- Lets the GM opt the whole session into "token steal": if the active team
-- misses the bonus title/artist guess, other teams get a shot at claiming
-- that token themselves before the round resolves.
alter table public.sessions add column steal_enabled boolean not null default false;

alter table public.round_history drop constraint round_history_event_type_check;
alter table public.round_history add constraint round_history_event_type_check
  check (event_type in ('placement', 'token_guess', 'trade', 'edit', 'steal'));
