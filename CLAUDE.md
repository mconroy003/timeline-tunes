# Timeline Tunes

A local multiplayer music-timeline guessing game. Expo (React Native) + Supabase. Full architecture, database schema, and build order live in `docs/PLAN.md` — read it before making any structural decisions.

## Key conventions

- **Single Game Master (GM) device** writes all game state; player devices are read-only spectators via Supabase Realtime.
- **RLS enforces write restrictions at the DB level**, not just the UI — see `docs/PLAN.md` §4 for the exact policies. Never rely on client-side checks alone for anything security-relevant.
- **Full timeline insertion mechanic**: teams place a new song anywhere within their whole existing timeline (not a simple before/after comparison against one reference point).
- **Song identity stays hidden from players** until a card is placed — never expose `title`/`artist`/`release_date` to player-readable tables or Realtime broadcasts. Only the GM's device resolves the full song record.
- **Use `release_date` (a real date), not a year integer**, anywhere placement correctness or tie-breaking is involved.
- **Song history tracking is per-GM** (`gm_song_plays`), not global — see §6 for the draw algorithm and its self-clearing fallback.
- **No app user can change `song_library`.** A GM's flag is saved to `song_flags` by a trigger (migration `0012`) and the song stays in the draw. The developer fixes songs in the Supabase dashboard, using the `flagged_songs` view.
- **Database changes go in a new numbered file in `supabase/migrations/`** — don't edit one that has already been applied.
- **Bump `version` in `app.json` before every production build/TestFlight submission** — see `docs/IOS_DEPLOYMENT.md` §4 for the bump-size convention. The iOS build number auto-increments via EAS (`appVersionSource: remote` + `autoIncrement: true` in `eas.json`), but the semver `version` string does not — it's a manual step, easy to forget.

## Stack

- Frontend: Expo (React Native) + Expo Router
- Backend: Supabase (Postgres + Realtime + Anonymous Auth), free tier
- Music: iTunes Search API preview clips via `expo-audio`
- Deployment: EAS Build → App Store Connect (iOS, TestFlight) + free APK sideload (Android, see `docs/ANDROID_DEPLOYMENT.md`) — Google Play Console is a possible later upgrade, not the current path

## Status

Version 1.4.0, in beta on TestFlight, with an APK for Android testers. The full game works: setup, joining by code, live boards, bonus tokens and steals, board editing, results and rematch.

There are no automated tests yet. Before finishing a change, run `npx tsc --noEmit`, and run `npm run lint` without adding to the existing errors.
