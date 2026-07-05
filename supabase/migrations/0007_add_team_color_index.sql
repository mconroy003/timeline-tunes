-- Host Setup redesign makes team color an explicit, host-assigned property
-- (cycled by tapping a dot during setup) rather than derived from
-- turn_order — see lib/teamColors.ts.
alter table public.teams add column color_index int not null default 0;
