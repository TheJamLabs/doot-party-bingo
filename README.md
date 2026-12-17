# Party Bingo

**Classic 90-ball UK bingo for the office party** — a standalone [Doot](https://github.com/virgilvox/doot-games) game plugin.

Every player joins by QR code and gets a **unique 3×9 ticket** (5 numbers + 4 blanks per row, the classic UK layout) dealt deterministically from the 1-90 pool, seeded by the room code + their player id — so tickets are reconnect-safe and never travel the relay. The host calls numbers from the big screen with a **two-step draw** (rolling tumbler + synthesized drumroll, then a number reveal pop + stinger). Players **manually daub** their own numbers on their phones (pulsing daubable cells, haptics, stamp animation, tap SFX). The host verifies every daub and every claim by re-deriving the ticket from the seed, so a tampered phone can't fake a win or a fastest-daub record.

- **Win patterns** (host lobby, default 1 Line + Full House): one complete row, two complete rows, or a full house (all 15 numbers).
- **Auto-draw**: optional timer-driven draws (2.5s / 5s / 10s intervals), pausable mid-game.
- **Fastest daub**: per-number client-clock reaction deltas, host-verified and tamper-clamped (<50ms rejected), flashed live on stage and phones, summarized at game end.
- **Sound**: **real recorded sound effects** from the [BBC Sound Effects archive](https://sound-effects.bbcrewind.co.uk/) (15 clips, trimmed + EBU R128-normalised, ~600 KB total, served from `public/party-bingo/sfx/`) with the synthesized Web Audio cues kept as an automatic fallback if a clip fails to load or decode. `daubTap` and `columnTone` stay synthesized (they fire too often to justify a file). Gesture-lazy unlock for phone autoplay, SSR-guarded. No ambient bed (SFX-only). Licence + per-clip credits: `docs/party-bingo-sfx-credits.md`.
- **Clue pictures**: ~1 in 4 numbers are "clue numbers" with a **real photograph** (Wikimedia Commons, free licences — CC0 / PD / CC BY / CC BY-SA; per-image credits in `docs/party-bingo-sfx-credits.md`). `MediaSlot` = `{number, image, fallback?, ...metadata}`, published in `/x/setup`. Rendering order: real photo (`<n>.jpg`, 640px) → generated FLUX sticker PNG (`<n>.png`, `MediaSlot.fallback`) → emoji glyph. The generated PNGs ship under `public/party-bingo/` as the in-game fallback; a host-pasted manifest or block content overrides the defaults.
- **Coloured balls**: shared `BingoBall` component — 3D ball tinted by the number's column band, white number patch, `sm`/`md`/`lg`/chip sizes — used on the host stage, the phone hero and the recent-calls strips alike.

## Layout

```
src/games/party-bingo/
  index.ts          defineGame(...) plugin entry (manifest, blocks, custom Host/Player components)
  block.ts          the parked `partybingo` round (content schema: media manifest, defaults to built-in clues)
  Host.vue          big-screen caller: lobby, two-step draw, daub verification, results
  Player.vue        phone surface: manual daub, claim button, fastest-daub ticker
  BingoBall.vue     shared coloured 3D ball (column-band hue, sm/md/lg/chip sizes)
  NumberTumbler.vue slot-machine reel for the rolling phase (reduced-motion fallback)
  GameResults.vue   results page (platform runtime slides, trimmed to this game)
  runtime-slides.ts pure slide derivation for GameResults
  audio.ts          Web Audio engine: plays the real BBC SFX clips, synthesized fallback
  sfx-files.ts      cue kind → mp3 mapping + resolver (SFX_BASE = /party-bingo/sfx/)
  sfx-files.test.ts vitest suite for the sfx mapping
  clues.ts          DEFAULT_CLUES (21 real photo slots w/ PNG fallback) + CLUE_EMOJI
  clues.test.ts     vitest suite for the clue manifest
  logic.ts          PURE, unit-tested rules: card deal, patterns, daub/claim verification, ranking
  logic.test.ts     vitest suite for logic.ts
public/party-bingo/ 21 clue JPGs (real photos) + 21 fallback PNGs + MEDIA-MANIFEST.json
                    + sfx/ (15 BBC SFX mp3s) — served at /party-bingo/
docs/party-bingo-sfx-credits.md  BBC RemArc + Wikimedia per-image credit tables
src/runtime/derive.ts  self-contained copy of the platform's seededShuffle (byte-identical)
```

This is a **custom-flow game** per the authoring contract (`docs/authoring-a-game.md` "Way 4"): it ships a custom `Host` + `Player` that drive the whole live show over the relay's custom `/x/` channels, with the parked round giving the engine something to sit on.

### Relay channels (CLASP custom channels via `room.publishExtra` / `onExtra`)

| Channel | Direction | Retention | Payload |
| --- | --- | --- | --- |
| `/x/setup` | host → all | retained | `{pool, autoDraw, winPatterns, media}` |
| `/x/draws` | host → all | `rolling` ephemeral, `called` retained | `{phase:'rolling', seq}` / `{phase:'called', draws, last, seq}` (~360 B at 90 numbers) |
| `/x/daub/<pid>` | phone → host | retained key | `{number, drawAt, daubAt, deltaMs}` (single-clock client deltas) |
| `/x/claim/<pid>` | phone → host | — | `{type: 'line'\|'twoline'\|'fullhouse'}` |
| `/x/fast` | host → all | retained, throttled ≤1/s | `{number, pid, name, deltaMs, prevDeltaMs}` |
| `/x/result` | host → all | retained | `{winners, fastest, daubCount, over}` |

All payloads are tiny JSON, well under the 64 KB relay frame cap; media rides as URLs only.

## Install into a Doot instance

`@doot-games/sdk`, `@doot-games/engine` and `@doot-games/ui` are **not published to npm** — they are workspace packages inside the doot-games monorepo. So the primary install path is a **folder drop** into the monorepo (the same path any first-party game takes):

1. Copy this repo's `src/games/party-bingo/` folder into the monorepo at `packages/games/src/games/party-bingo/`.
2. Copy `src/runtime/derive.ts`'s `seededShuffle` usage: the plugin imports it from `../../runtime/derive`, which already exists in the monorepo (`packages/games/src/runtime/derive.ts`) — byte-identical, so no change is needed there. (In the standalone repo the copy lives at `src/runtime/derive.ts` so tests run without the monorepo.)
3. Register the plugin in `packages/games/src/registry.ts`:
   ```ts
   import { partyBingo } from './games/party-bingo'
   // ... add `partyBingo` to `builtinPlugins`
   ```
4. Add the matching catalog entry in `packages/games/src/catalog.ts`:
   ```ts
   { id: 'party-bingo', name: 'Party Bingo', version: '0.1.0', flagship: false,
     description: 'Classic 90-ball UK bingo. Numbers roll in with a drumroll; tap your numbers when the host calls them.' },
   ```
   (A catalog test keeps registry and catalog in sync.)
5. The plugin needs `@doot-games/sdk`, `@doot-games/engine` and `@doot-games/ui` — already workspace deps of `packages/games`, so no new package.json entries are required when dropped in.

URL-registered **external plugins** are specified in the platform PRD (§9) but not yet implemented; when that bridge lands, this folder's contract is what an external plugin implements. Until then, folder-drop is the path.

## Run the tests

```sh
npm install   # dev deps only (vitest, vue, typescript) — the plugin's @doot-games/* imports
              # are resolved by the host monorepo at runtime; the pure logic under test
              # (logic.ts) has no @doot-games imports, so tests run standalone.
npm test      # vitest run — 69 tests over card deal, patterns, verification, ranking, media, sfx mapping
```

## Design notes

- **Host is the sole authority.** Daubs verify against a re-derived card + the drawn set; claims verify against the host-verified daub set (a cell counts only if the host saw a verified daub for it). Fastest-daub deltas below 50 ms are clamped, not trusted.
- **Relay-only live state.** Nothing touches the DB during play; all live state rebuilds from retained channels, including a reloaded host (`tryRestore` rebuilds the draw order from retained `/x/setup` + `/x/draws`, and holds daubs/claims that land first).
- **Accessibility.** `prefers-reduced-motion` kills the tumbler/pulse; ARIA live status bar on phones; coverage marked by shape (corner dot), not color alone; ≥44px tap targets; the drumroll is skippable (host tap during roll reveals immediately).

## License

MIT