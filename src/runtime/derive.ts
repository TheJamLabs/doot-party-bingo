/**
 * The deterministic seeded shuffle the card deal and the call order ride on.
 *
 * This is a self-contained copy of the platform's `seededShuffle`
 * (packages/games/src/runtime/derive.ts in virgilvox/doot-games) so this plugin
 * is a standalone package. The algorithm MUST stay byte-identical to the
 * platform's: a card is `buildCard(roomCode, pid, pool, size)` and is re-derived
 * identically on every client and on reconnect, so any change here would deal
 * different cards than the platform expects. If the platform ever changes its
 * PRNG, copy the new version here verbatim.
 */

/** A 32-bit hash of a string seed (xfnv1a), to seed the PRNG below. */
function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  }
  return h >>> 0
}

/** mulberry32: a tiny deterministic PRNG so every client shuffles identically. */
function mulberry32(a: number): () => number {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A deterministic Fisher-Yates shuffle seeded by a string (room-stable order). */
export function seededShuffle(seed: string): <T>(items: T[]) => T[] {
  return <T>(items: T[]): T[] => {
    const rng = mulberry32(hashSeed(seed))
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[out[i], out[j]] = [out[j] as T, out[i] as T]
    }
    return out
  }
}