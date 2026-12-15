# Timeline Tunes — Project Plan

**Model:** Single Game Master (GM) device controls the game and judges answers manually. Team/player devices are read-only spectators of shared game state.

This assumption changes the architecture in a good way: since only one device ever writes to the database, you don't need complex multi-writer conflict handling, and you don't need a fuzzy text-matching engine — the GM's own ears/eyes are the judge.

---

## 1. Confirmed Design Decisions

1. **Timeline placement = full insertion.** Each team maintains a chronologically sorted timeline of correctly-placed cards. On a new song, the team must pick *where in the whole timeline* it goes (i.e., which gap between existing cards, or before the first / after the last). First to 10 correctly placed cards wins.
2. **Scoring = timeline length.** No separate point counter — score is literally the number of correctly placed cards.
3. **Song/artist identity is GM-only, hidden from teams.** Teams hear the preview and guess blind; the GM sees title/artist/date on their device to judge both the placement and the bonus token guess. This has a real architecture implication — see §4 and §5.
4. **Tokens**: earned by correctly naming song + artist (GM's call), 3 tokens spend to reroll the current song before locking in a placement guess.
5. **Board visibility:** players can see the *entire* shared game board — every team's full timeline, all placed cards — at all times. What stays hidden is only the GM's in-progress judging view (the currently-playing, not-yet-placed song's identity).
6. **Tie-break = release date, not just year.** When two cards would land in the same year, the actual release date decides the correct slot — so the app needs full dates, not just a year integer.
7. **MVP includes a Who Won screen + rematch flow**, triggered the moment any team hits `target_score`. A rematch keeps the same room and never replays a song already heard that game night (see §5 for the fix this required).
8. **Turn indicator** on the player board — a nice-to-have, but in scope for MVP.
9. **Per-game stats recap** on the Who Won screen (tokens earned, trades used, correct/incorrect guesses) — no long-term persistence needed, just for that game.
10. **Song history is tracked per-GM**, not globally — each GM has their own "recently played" exclusion so multiple hosts don't interfere with each other's variety. If that exclusion would ever leave too few songs to draw from, it's dropped for that draw rather than blocking play (self-clearing, no manual reset needed).

---

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Expo (React Native) + Expo Router | Cross-platform, you already have exposure |
| Backend | Supabase (Postgres + Realtime + Auth) | No custom server needed; free tier covers this easily |
| Music | Apple Music API (preview URLs) via Expo AV / expo-audio | 30-sec previews, no subscription required for playback |
| Auth | Supabase Anonymous Auth | Each device gets an identity without login friction — needed to enforce "only GM can write" |

**No custom backend server is needed.** Supabase's Postgres + Realtime + Row Level Security (RLS) covers everything except one thing: if you want to *dynamically search* the Apple Music catalog (not just play a hardcoded list), Apple requires a signed developer token generated with your private key (ES256), which **must not live in the client app**. That's the one place a tiny serverless function (Supabase Edge Function, free tier) earns its keep — it mints a short-lived Apple Music developer token on request. If you're fine curating a fixed song library up front, you can skip this entirely for MVP.

---

## 3. Architecture

```
┌───────────────────────────────────────────────────────────┐
│                      Expo App (Client)                     │
│                                                             │
│   ┌─────────────────┐        ┌───────────────────────┐    │
│   │   GM Device      │        │   Player Devices (N)   │    │
│   │  - creates room  │        │  - join via room code  │    │
│   │  - plays audio   │        │  - view live board      │    │
│   │  - judges guesses│        │  - read-only            │    │
│   │  - edits board   │        └───────────┬─────────────┘   │
│   └────────┬─────────┘                    │                 │
└────────────┼───────────────────────────────┼─────────────────┘
             │ writes                        │ subscribes (read)
             ▼                               ▼
┌───────────────────────────────────────────────────────────┐
│                        Supabase                             │
│  ┌────────────┐  ┌─────────────┐  ┌───────────────────┐   │
│  │  Postgres   │  │  Realtime   │  │  Anonymous Auth     │   │
│  │  (RLS:      │  │ (broadcasts │  │  (gives each device │   │
│  │  GM-only    │  │  row changes│  │   an auth.uid())    │   │
│  │  writes)    │  │  to all)    │  └───────────────────┘   │
│  └────────────┘  └─────────────┘                            │
│  ┌───────────────────────────────────────────┐              │
│  │ Edge Function: apple-music-token (optional) │              │
│  │  mints signed Apple Music developer JWT      │              │
│  └───────────────────────────────────────────┘              │
└───────────────────────────────────────────────────────────┘
             │
             ▼
┌───────────────────────────────────────────────────────────┐
│                  Apple Music API (external)                 │
│              song search + 30-sec preview URL                │
└───────────────────────────────────────────────────────────┘
```

---

## 4. Database Schema

### `sessions` (a "room")
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| code | text, unique | short join code, e.g. `XKCD42` |
| gm_user_id | uuid | FK → `auth.users`, set on creation — this is the write-authority |
| status | text | `lobby` \| `playing` \| `ended` |
| target_score | int | default 10 |
| current_team_id | uuid | nullable — whose turn it is right now; drives the turn indicator on player boards |
| winner_team_id | uuid | nullable — set when status flips to `ended` |
| current_round | jsonb | `{ song_id, preview_url, phase }` — **no title/artist/release_date here**, see hiding note below |
| created_at | timestamptz | |

`phase` inside `current_round` drives the UI state machine: `idle → playing_audio → awaiting_placement → awaiting_token_guess → resolved`

**Hiding song identity from players:** `current_round` is broadcast to every subscribed device via Realtime, so it must never contain `title`/`artist`/`release_date` — only `song_id` (an opaque reference) and `preview_url` (fine to expose, since hearing the preview *is* the game). The GM's device separately looks up the full song record — title/artist/release date — from `song_library`, which is **not** readable by player devices at all (RLS restricts `SELECT` on that table to the GM only). This way the hiding isn't a UI convention that a curious player could bypass by reading network traffic — it's enforced at the database level.

### `teams`
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| session_id | uuid | FK → sessions |
| name | text | |
| timeline | jsonb[] | ordered array of placed songs, sorted by release date: `[{ song_id, title, artist, release_date }]` |
| tokens | int | default 0 |
| turn_order | int | for rotating whose turn it is |

Once a card is correctly placed, its title/artist/release date get copied into `teams.timeline` — that's fine to expose at that point, since it's now public knowledge on the shared board (players see every team's full timeline at all times, not just their own — the only thing that stays hidden is the GM's in-progress judging view of the currently-playing song). It's only the *currently playing, not-yet-placed* song that must stay hidden.

Score is derived as `array_length(timeline)`, not stored separately — this avoids the two ever getting out of sync. If you'd rather store it explicitly for simplicity/debugging, that's a fine tradeoff too.

**Full insertion mechanic:** because the team is placing into their *whole* timeline, the UI shows their existing cards in order with a "slot" (gap) before, between, and after each one. The team points at a slot; the GM taps that slot index. Validation compares the new song's `release_date` (full date, not just year) against the sorted `timeline` — since ties resolve by actual release date, storing real dates instead of a bare year integer removes the ambiguity entirely; there's no separate tie-break rule needed once you're comparing real dates.

### `song_library`
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| title | text | |
| artist | text | |
| release_date | date | full date, not just year — needed for exact tie-breaking during placement |
| preview_url | text | Apple Music preview URL |
| tags | text[] | optional: decade, genre — derivable from `release_date` but handy to store directly for filtering |
| for_review | bool | default `false` — set when a GM flags a song's data as bad mid-game; excluded from every draw (and from ever becoming a seed card) until manually reviewed and cleared |

No play-history columns live here anymore — that tracking is per-GM now, not global (see `gm_song_plays` below). And "already played this session" no longer needs its own column either: it's just derived from `round_history` (any `song_id` already logged with `event_type = 'placement'` for the current `session_id`) — one less thing to keep in sync.

### `gm_song_plays` (per-GM play history — new)
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| gm_user_id | uuid | FK → `auth.users` |
| song_id | uuid | FK → `song_library` |
| times_played | int | default 0, incremented each draw |
| last_played_at | timestamptz | |

Unique constraint on `(gm_user_id, song_id)` — one row per song per GM, upserted every time that GM draws that song. This is what makes the exclusion personal: your play history and Will's (if he ever hosts) never interfere with each other.

**Growth is self-bounded, not a cleanup concern:** because draws upsert rather than insert, this table can never exceed `(number of GMs) × (song_library size)` — it doesn't grow with how many games get played, only with how many *distinct* songs a GM has ever drawn. No periodic cleanup is needed here. (The tables that *do* grow unboundedly with usage — `sessions`, `teams`, `round_history` — are addressed in the `round_history` section below; cleanup for those is deliberately deferred, see that note.)

**⚠️ One thing worth flagging:** this only works as "tied to the person" for as long as `gm_user_id` stays stable across app sessions. With Supabase Anonymous Auth, that identity is a token stored on the device — it survives normal app use (closing/reopening the app) but *not* a fresh install, a cleared app data, or a different device. For personal use where you're reliably the one hosting from the same phone, this is a non-issue. If you ever want it to survive a reinstall or work across your devices, the fix is a trivial one-time "enter a GM name" step that gets used as a stable key instead of relying purely on the anon auth token — worth keeping in mind, not worth building for MVP.

### `round_history` (per-game event log — powers undo, manual correction, *and* the Who Won recap)
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| session_id | uuid | FK |
| team_id | uuid | FK |
| event_type | text | `placement` \| `token_guess` \| `trade` \| `edit` |
| song_id | uuid | nullable — not relevant for `edit` events |
| correct | bool | nullable — used for `placement`/`token_guess` outcomes |
| release_date_override | date | nullable — set only on `edit` events, when the GM manually corrects a wrong date |
| created_at | timestamptz | |

Every meaningful action during a game appends a row here: a placement result, a token-guess result, a trade being spent, a manual edit. This single table does triple duty:

1. **Undo/audit** — same as before, a record of what happened and why.
2. **Who Won recap** — at game end, one query grouped by `team_id, event_type` gives you correct placements, tokens earned, and trades used per team, with zero extra bookkeeping during play.
3. **No long-term storage concern** — this is scoped to a single `session_id` and only needs to live for that game night; nothing here needs to persist beyond it (you could periodically clean up old sessions' rows later, but that's a non-issue on Supabase's free tier at this scale).

**Unlike `gm_song_plays`, this one (plus `sessions` and `teams`) genuinely does grow without bound** — a new row per event, per session, forever, with no automatic deletion. Deliberately deferred rather than solved: at personal-use scale (a session's worth of events is maybe 20–30 small rows) this is nowhere near Supabase's free-tier 500MB cap even after hundreds of game nights, so it's not worth building cleanup for until it's an actual problem. If it ever is, the fix is a periodic purge of `sessions` (and their `teams`/`round_history` rows) past `status = 'ended'` and older than some cutoff — not `gm_song_plays`, which never needs it.

### Row Level Security (the important part)

- **`sessions`**: `SELECT` allowed for anyone who knows the row (or matches by `code`); `UPDATE`/`INSERT` only where `auth.uid() = gm_user_id`.
- **`teams`**: `SELECT` open to anyone in the session; `UPDATE` only allowed via a check that the requesting user is the `gm_user_id` on the parent session (RLS policy with a subquery/join back to `sessions`).
- **`song_library`**: `SELECT` restricted to any authenticated GM (`auth.uid()` matching any `gm_user_id` in `sessions`). `UPDATE` restricted to users listed in `catalog_editors` (migration `0011`), because anyone can become a GM by signing in anonymously and creating a session. A GM who isn't on the list can still correct a song for their own game; the shared catalog row just doesn't change. Players never query this table directly. No `INSERT`/`DELETE` policy — new songs are still only added by the developer via the sourcing script using the service role key.
- **`catalog_editors`**: each user can `SELECT` only their own row, and no one can write to it through the API. The developer adds editors in the Supabase SQL editor.
- **`gm_song_plays`**: `SELECT`/`INSERT`/`UPDATE` restricted to `auth.uid() = gm_user_id` — each GM can only see and write their own play history, which is exactly the isolation this feature needs.
- **`round_history`**: `INSERT`/`SELECT` gated the same way as `teams`.

This is the mechanism that actually enforces "only the GM device can change game state" — it's not just a UI convention, it's enforced at the database level, so a player's device physically cannot cheat by writing to `teams` even if someone reverse-engineers the app.

---

## 5. Game Flow (State Machine)

```
idle
  │ GM taps "Play Song" (draws from song_library per the §6 algorithm; upserts gm_song_plays for this GM)
  ▼
playing_audio  ──────────────► (30-sec preview plays on GM device; players see "🎵 Playing…")
  │ GM taps "Ready for Guess"
  ▼
awaiting_placement  ──────────► Team points at a slot in their own timeline
  │                              GM taps that slot on the team's timeline UI
  ▼
  ├─ app computes correct slot from song.release_date vs. sorted timeline
  ├─ log `placement` event to round_history
  ├─ if correct → insert into team's timeline at that position
  └─ either way → offer token guess
       │
       ▼
awaiting_token_guess ─────────► Team says song + artist out loud
  │ GM taps Correct or Incorrect (title/artist visible only on GM's screen)
  │ log `token_guess` event to round_history; if correct, teams.tokens += 1
  ▼
resolved
  │
  ▼
check target_score ──────────► if any team hit target_score → session.status = 'ended', winner_team_id set, show Who Won screen
  │ else
  ▼
advance sessions.current_team_id to next team → back to idle
```

**Turn indicator:** `sessions.current_team_id` is just another Realtime-broadcast field, so the player board view can highlight whichever team it points to with zero extra plumbing — same subscription you're already using for the rest of the board.

**Trading (3 tokens):** add a "Trade Song" button visible only during `awaiting_placement`, enabled when `tokens >= 3`. On tap: deduct 3 tokens, log a `trade` event to `round_history`, discard current song, pull a new one, restart the round for that same team.

**Who Won + Rematch:** when a team's timeline length hits `target_score`, the GM writes `sessions.status = 'ended'` plus `winner_team_id`. Every subscribed device (GM and players alike) reacts to that status change and swaps to a Who Won screen showing the final boards plus a per-team recap (correct placements, tokens earned, trades used — one grouped query against `round_history` for this `session_id`, per §4).

"Rematch" resets team state (`timeline`/`tokens` back to empty/zero, `status` back to `lobby`, `current_team_id`/`winner_team_id` cleared) but **keeps the same `session_id`**. That last part is what guarantees no immediate repeats: the within-game exclusion in §6 is derived from `round_history` rows tied to `session_id`, so as long as a rematch continues under that same id, every song from the prior game in that room stays excluded automatically — no separate tracking needed, it falls out of the design for free. If a room somehow exhausts its whole library across several rematches in one very long night, the practical answer is just to start a fresh room (new code) rather than adding fallback logic for what's realistically a rare edge case given a 150–300 song library.

**Editing the board:** a GM-only "Edit Mode" screen per team — tap any card in their timeline to delete it, or tap to open a small form to correct its release date (writes to both `teams.timeline` and a `round_history` row with `event_type = 'edit'`).

---

## 6. Song Sourcing & Avoiding "It Feels Random" Fatigue

This is really two separate problems: **getting a good-sized library**, and **drawing from it well**. Most "it feels random / same songs keep showing up" complaints in projects like this trace back to one of: too small a library, a biased shuffle, or no memory of what's been played across past games. Here's how to attack each.

### Building the library

- **Start from a public reference list, don't invent one from memory.** Wikipedia maintains year-by-year "Billboard Hot 100" (or UK Singles Chart, etc.) pages — these give you a clean, well-documented `title / artist / year` triple for hundreds of well-known songs per decade, which sidesteps the "whose memory of the release year is right" problem. Pull these programmatically (a script that scrapes/parses the list) rather than typing them by hand — much less error-prone and easy to regenerate for more decades/genres later.
- **Get exact release dates from the Apple Music API itself, not the chart list.** The chart pages typically only give you a year, but since ties now resolve by actual date, you need the real thing — Apple Music's catalog lookup returns a `releaseDate` attribute per track/album, so the flow is: pull `title`/`artist` candidates from the chart list, then look each one up against Apple Music to get both the `preview_url` *and* the precise `releaseDate` in one pass.
- **Cross-reference each candidate against the Apple Music API** to confirm it actually has a preview URL available — not every song does, and you want to filter your library down to only playable songs before a game night, not discover a dead preview mid-round.
- **Target size:** aim for at least 150–300 songs before you feel like the pool is "big enough." A typical game only draws ~15–25 songs, so with a small library (say, 40 songs) you'll hit repeats across game *nights* almost immediately, which is very likely what caused the "feels random" complaint before — the algorithm was probably fine, the deck was just too small.
- **Tag songs by decade/genre** (`tags` column above) — this lets you optionally guarantee spread (e.g., "don't let the first 5 draws all be from the 2010s") rather than pure chance clustering, which is a separate axis from "repeats" but contributes to a game *feeling* random in a bad way even when the RNG is technically fine.

### Drawing without it feeling repetitive

Two layers, stacked, both scoped to the current GM (`gm_user_id`):

1. **Within a single game:** hard rule, no fallback needed. Exclude any `song_id` already logged in `round_history` for this `session_id`. Draw the rest with `ORDER BY random() LIMIT 1` — Postgres's `random()` is a solid uniform shuffle at the SQL level, no need to hand-roll one client-side.
2. **Across games, for this GM, with a self-clearing fallback:** exclude songs this GM has played "recently" — defined as within the last **30 days**, via `gm_song_plays.last_played_at`. If applying that exclusion (on top of #1) would leave too few songs to realistically finish a game, drop the recency exclusion for that draw instead of blocking play. "Too few" is just a size check against what you're pulling from — a sensible floor is something like `remaining songs needed this game × 2`, so there's always headroom.

   ```sql
   -- try the exclusion-respecting pool first
   WITH eligible AS (
     SELECT sl.* FROM song_library sl
     LEFT JOIN gm_song_plays gp
       ON gp.song_id = sl.id AND gp.gm_user_id = :gm_user_id
     WHERE sl.id != ALL(:already_played_this_session)
       AND (gp.last_played_at IS NULL OR gp.last_played_at < now() - interval '30 days')
   )
   SELECT * FROM eligible ORDER BY random() LIMIT 1;
   -- app checks: did that query return enough rows to comfortably finish the game?
   -- if not, re-run without the gp.last_played_at filter (still respecting #1)
   ```

   This is the self-clearing behavior you described: nothing gets manually reset, and no history rows get deleted (so your all-time stats stay intact) — the 30-day exclusion just silently stops being enforced once it would otherwise block play, and starts applying again naturally as your `gm_song_plays` timestamps age past 30 days.
3. **Common shuffle bug to avoid:** if you ever shuffle an array client-side instead of querying, don't use `array.sort(() => Math.random() - 0.5)` — it's a well-known biased shuffle that clusters more than true randomness. Use a proper Fisher-Yates shuffle, or just lean on Postgres `random()` as above and skip client-side shuffling entirely.

Practically: #1 keeps a single game feeling fresh; #2 is what actually fixes "the same songs keep popping up" across multiple game nights for the same GM, which sounds like the real complaint from before — and the fallback means a smaller library degrades gracefully instead of hard-stopping play.

---

## 7. Frontend Structure

```
app/
├── index.tsx                 # Home: Create Room / Join Room
├── gm/
│   ├── setup.tsx              # Create session, add teams, set target score
│   ├── game.tsx                # Main GM control screen (play/judge/trade)
│   ├── edit-team.tsx           # Manual board correction screen
│   └── who-won.tsx             # Final results + Rematch button (GM view)
└── join/
    ├── [code].tsx              # Player/spectator view — full board, read-only
    └── who-won.tsx             # Final results screen (player view)

components/
├── AudioPlayer.tsx            # Wraps expo-audio for preview playback
├── TeamTimeline.tsx           # Renders a team's placed-card timeline
├── JudgeControls.tsx          # Correct/Incorrect buttons for GM
├── TokenTradeButton.tsx
├── RoomCodeBanner.tsx
├── TurnIndicator.tsx            # Highlights sessions.current_team_id on player boards
└── WinnerBanner.tsx            # Shared results + stats recap (used by both who-won screens)

hooks/
├── useSession.ts               # Subscribes to `sessions` row via Realtime
├── useTeams.ts                  # Subscribes to `teams` rows via Realtime
├── useGmActions.ts              # All write operations (GM device only)
└── useAudioPreview.ts

lib/
├── supabase.ts
└── appleMusic.ts                # search + preview URL fetch (calls edge fn if needed)
```

**State management:** same rule as before — Realtime + Supabase is your source of truth for anything shared across devices; local `useState` for UI-only stuff (which modal is open, is audio buffering). You shouldn't need Redux/Zustand for this app.

---

## 8. Deployment Strategy

Since you've already paid the Apple Developer fee, here's the realistic free-tier-everywhere-else plan:

| Piece | Tool | Cost |
|---|---|---|
| Build (iOS + Android) | **EAS Build** (Expo's free tier — limited monthly builds, plenty for solo dev) | Free |
| iOS distribution | App Store Connect (you're already enrolled) | Already paid ($99/yr) |
| Android distribution | Two options below | See below |
| Backend | Supabase free tier (500MB DB, 2GB bandwidth/mo, 50k monthly active users on Realtime) | Free |
| Apple Music token minting | Supabase Edge Function (free tier: 500k invocations/mo) | Free |

**Android — two paths:**
1. **Google Play Console** — $25 one-time (not recurring), lets you publish properly, use internal testing tracks for you/Will before going public. Given you already committed to Apple, this is the natural pairing.
2. **Free/sideload route** — build an `.apk` via EAS Build and just install it directly on your and Will's phones (no Play Store at all). Zero cost, but no App Store polish, no auto-updates via store.

Given you're already paying for Apple distribution, I'd lean toward just paying the $25 once for Google Play too — it's a one-time fee, not recurring, and gets you real update management (OTA updates work via `expo-updates` on both platforms regardless, but store presence still matters for install ease with friends).

**OTA updates:** once published, use `expo-updates` (free, built into EAS) to push JS-only changes without a full store resubmission — handy for bug fixes and small tweaks after you and Will start playing.

---

## 9. Suggested Build Order

1. **Song library first** — build/scrape the curated list, verify preview URLs, load into `song_library`. Do this before any app code; it de-risks the part that burned you last time.
2. **Static UI** — GM screen + player screen with hardcoded fake data, no Supabase yet.
3. **Supabase setup** — tables (including `gm_song_plays`), RLS policies (including the GM-only `song_library` and `gm_song_plays` visibility), anonymous auth wired up.
4. **Room creation + join by code** — GM creates a session, second device joins via code, both can see the (empty) shared state.
5. **Realtime sync** — confirm a write on the GM device shows up live on the player device.
6. **Core round loop with full insertion** — draw a song (hidden from players), GM judges the slot placement, timeline updates correctly.
7. **Token + trade mechanic**.
8. **Manual edit mode** for correcting boards.
9. **Apple Music integration** — swap to real preview playback if not already using it from step 1.
10. **Polish** — animations, error/loading states, Who Won screen + Rematch flow at target score.
11. **Deploy** — EAS Build → TestFlight (iOS) + internal testing track (Android) → real store release.

---

## 10. Open Questions Before You Start Coding

All the major open questions from earlier rounds are resolved. The one small thing worth a gut-check once you're actually playtesting: the least-recently-used fallback mentioned in §5 for a room that's exhausted its unused song pool after several rematches — worth confirming that behavior feels right once you hit it in practice, rather than designing it further in the abstract right now.
