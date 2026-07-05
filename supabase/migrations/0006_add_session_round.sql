-- The "Spotlight Stage" GM screen redesign surfaces a "ROUND {n}" indicator,
-- which nothing tracked before — incremented in continueToNextTeam whenever
-- the turn order wraps back to the first team (useGmActions.ts).
alter table public.sessions add column round int not null default 1;
