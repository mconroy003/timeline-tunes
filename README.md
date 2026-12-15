# Timeline Tunes

A music party game for phones. One person hosts and plays short clips of songs, and each team works out where the song belongs in their timeline of release dates. Everyone else joins with a room code and follows the board live.

It's built with React Native (Expo) and Supabase, and is in beta on TestFlight. Android testers install an APK.

## How to play

1. The host, called the Game Master or GM, plays a clip of a mystery song.
2. The team whose turn it is decides where the song fits in their timeline.
3. If they're right, the card stays in their timeline.
4. They can also name the song and artist to earn a bonus token. Three tokens swap a song for a new one.
5. The first team to reach the target score wins. The host sets it between 5 and 20 songs.

Hosts can also play solo, mirror the game to a TV without showing the answer, or let other teams steal a missed bonus token.

## How it works

```mermaid
flowchart LR
  GM[GM's phone] -->|writes game state| DB[(Supabase Postgres)]
  DB -->|live updates| P1[Player's phone]
  DB -->|live updates| P2[Player's phone]
```

- **Only the GM's phone changes the game.** With a single writer, there are no conflicting edits to resolve. Postgres row-level security enforces this, so it doesn't depend on the app behaving.
- **Players don't need an account.** Each phone signs in anonymously, which gives it an identity for the security rules to check.
- **Players' screens aren't sent the answer early.** The live update holds the song's ID and clip. The title, artist and release date are added only once the round is over.
- **Nobody can change the song list from the app.** A GM can flag a song with a wrong title or date, and the flag goes on a list for me to fix.
- **Songs don't repeat too soon.** A song is never drawn twice in the same room, and songs the GM played in the last 30 days are skipped while there are others left.

The 978 songs come from Billboard year-end charts. A script matches each one with the iTunes Search API to get its release date and clip. Other scripts check the dates against MusicBrainz and replace live and acoustic versions.

## Project layout

| Folder | What's in it |
| --- | --- |
| `app/gm/` | GM screens: setup, the game, board editing, results |
| `app/join/` | Player screens: join by code, live board, results |
| `components/`, `hooks/`, `lib/` | Shared UI, live data and game actions, game rules |
| `supabase/migrations/` | Database tables and security rules |
| `scripts/song-library/` | Scripts that build and check the song list |
| `docs/` | Project plan, release steps and playtest feedback |

## Run it locally

You'll need Node.js and a Supabase project.

1. In Supabase, turn on anonymous sign-ins, then run the files in `supabase/migrations/` in order.
2. Load `data/song-library.json` into the `song_library` table. `releaseDate` goes in `release_date`, and `previewUrl` goes in `preview_url`. There's no script for this step yet.
3. Copy `.env.example` to `.env` and add your project's URL and anon key.
4. Install and start the app:

   ```bash
   npm install
   npx expo start
   ```

Press `w` to open it in a browser. To run it on a phone, make a development build first by following the [iOS](docs/IOS_DEPLOYMENT.md) or [Android](docs/ANDROID_DEPLOYMENT.md) steps.

## How it was built

I built this with Claude Code. The [project plan](docs/PLAN.md) covers the design, database and build order, and [CLAUDE.md](CLAUDE.md) has the rules Claude follows in this repo. After the first game night, I turned the players' comments into [a list of fixes](docs/feedback/feedback_001.md).
