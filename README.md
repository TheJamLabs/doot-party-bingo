# Party Bingo

**75-ball US-style number bingo for the office party** — a standalone [Doot](https://github.com/virgilvox/doot-games) game plugin.

Every player joins by QR code and gets a **unique 5×5 card** dealt deterministically from the 75-ball pool (B·1-15 / I·16-30 / N·31-45 / G·46-60 / O·61-75, free center), seeded by the room code + their player id — so cards are reconnect-safe and never travel the relay. The host calls numbers from the big screen with a **two-step draw** (rolling tumbler + synthesized drumroll, then a column-color reveal pop + stinger). Players **manually daub** their own cells on their phones (pulsing daubable cells, haptics, stamp animation, tap SFX). The host verifies every daub and every claim by re-deriving the card from the seed, so a tampered phone can't fake a win or a fastest-daub record.

- **Win patterns** (host lobby, default Line + Full House): any row/column/diagonal, the four corners, or a full house.
- **Auto-draw**: optional timer-driven draws (2.5s / 5s / 10s intervals), pausable mid-game.
- **Fastest daub**: per-number client-clock reaction deltas, host-verified and tamper-clamped (<50ms rejected), flashed live on stage and phones, summarized at game end.
- **Sound**: 9 synthesized Web Audio cues (drumroll, reveal, daub tap, nope, fastest-daub sting, fanfare, full-house fanfare, per-column tones, ambient bed) — zero assets, gesture-lazy, SSR-guarded. A per-number `MediaSlot` manifest (`{number, sfx?, videoUrl?, musicUrl?}`) is published in `/x/setup` and ready for real media later (v1 ships `media: []`).

## Layout

```
src/games/party-bingo/
  index.ts          defineGame(...) plugin entry (manifest, blocks, custom Host/Player components)
  block.ts          the parked `partybingo` round (content schema: size + media manifest)
  Host.vue          big-screen caller: lobby, two-step draw, daub verification, results
  Player.vue        phone surface: manual daub, claim button, fastest-daub ticker
  NumberTumbler.vue slot-machine reel for the rolling phase (reduced-motion fallback)
  GameResults.vue   results page (platform runtime slides, trimmed to this game)
  runtime-slides.ts pure slide derivation for GameResults
  audio.ts          synthesized Web Audio engine (lazy, client-only)
  logic.ts          PURE, unit-tested rules: card deal, patterns, daub/claim verification, ranking
  logic.test.ts     vitest suite for logic.ts
src/runtime/derive.ts  self-contained copy of the platform's seededShuffle (byte-identical)
```

This is a **custom-flow game** per the authoring contract (`docs/authoring-a-game.md` "Way 4"): it ships a custom `Host` + `Player` that drive the whole live show over the relay's custom `/x/` channels, with the parked round giving the engine something to sit on.

### Relay channels (CLASP custom channels via `room.publishExtra` / `onExtra`)

| Channel | Direction | Retention | Payload |
| --- | --- | --- | --- |
| `/x/setup` | host → all | retained | `{size, pool, autoDraw, winPatterns, media}` |
| `/x/draws` | host → all | `rolling` ephemeral, `called` retained | `{phase:'rolling', seq}` / `{phase:'called', draws, last, seq}` (~300 B at 75 numbers) |
| `/x/daub/<pid>` | phone → host | retained key | `{number, drawAt, daubAt, deltaMs}` (single-clock client deltas) |
| `/x/claim/<pid>` | phone → host | — | `{type: 'line'\|'corners'\|'fullhouse'}` |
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
     description: '75-ball number bingo. Numbers roll in with a drumroll; tap your cells when the host calls them.' },
   ```
   (A catalog test keeps registry and catalog in sync.)
5. The plugin needs `@doot-games/sdk`, `@doot-games/engine` and `@doot-games/ui` — already workspace deps of `packages/games`, so no new package.json entries are required when dropped in.

URL-registered **external plugins** are specified in the platform PRD (§9) but not yet implemented; when that bridge lands, this folder's contract is what an external plugin implements. Until then, folder-drop is the path.

## Run the tests

```sh
npm install   # dev deps only (vitest, vue, typescript) — the plugin's @doot-games/* imports
              # are resolved by the host monorepo at runtime; the pure logic under test
              # (logic.ts) has no @doot-games imports, so tests run standalone.
npm test      # vitest run — 41 tests over card deal, patterns, verification, ranking, media
```

## Design notes

- **Host is the sole authority.** Daubs verify against a re-derived card + the drawn set; claims verify against the host-verified daub set (a cell counts only if the host saw a verified daub for it). Fastest-daub deltas below 50 ms are clamped, not trusted.
- **Relay-only live state.** Nothing touches the DB during play; all live state rebuilds from retained channels, including a reloaded host (`tryRestore` rebuilds the draw order from retained `/x/setup` + `/x/draws`, and holds daubs/claims that land first).
- **Accessibility.** `prefers-reduced-motion` kills the tumbler/pulse; ARIA live status bar on phones; coverage marked by shape (corner dot), not color alone; ≥44px tap targets; the drumroll is skippable (host tap during roll reveals immediately).

## License

MIT