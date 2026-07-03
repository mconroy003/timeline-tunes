-- Each team gets a revealed "seed card" at setup to anchor their timeline
-- (see docs/PLAN.md §9 step 2 discussion) — it never counts toward score
-- (`timeline` stays the pure scored array), so it needs its own column
-- rather than living inside `timeline`. Stored as a full denormalized copy
-- (title/artist/release_date), same pattern as placed timeline cards, so
-- player devices can display it without ever reading `song_library`.
alter table public.teams add column seed_card jsonb;
