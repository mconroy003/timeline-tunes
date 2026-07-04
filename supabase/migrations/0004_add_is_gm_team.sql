-- Lets the GM designate one team as their own, so the game screen knows
-- when to hide song identity from itself during that team's turn (the GM
-- also playing as a team member shouldn't see the answer before their own
-- team gets to guess).
alter table public.teams add column is_gm_team boolean not null default false;
