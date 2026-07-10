-- Lets the GM opt the whole session into "screencast mode": when their
-- device is mirrored to a shared display, every team's turn (not just a
-- designated is_gm_team) should hide song identity behind an explicit
-- Reveal tap, since anyone watching the shared screen can see it —
-- including the team currently guessing.
alter table public.sessions add column screencast_mode boolean not null default false;
