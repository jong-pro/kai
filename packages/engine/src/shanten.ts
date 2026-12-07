/**
 * Shanten (standard, chiitoitsu, kokushi) and tile efficiency (ukeire) over 34-slot count arrays.
 * Shanten -1 = complete hand, 0 = tenpai.
 */
import { fromKind, kind, type Tile } from "./tiles.ts";

const TERMINAL_HONOR_KINDS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** Standard-form shanten. `melds` = number of called/kan melds already fixed. */
export function standardShanten(counts: number[], melds = 0): number {
  const c = [...counts];
  let best = 8;
  const dfs = (i: number, m: number, t: number, pair: boolean) => {
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      const mm = m + melds;
      const tt = Math.min(t, 4 - mm);
      const s = 8 - 2 * mm - tt - (pair ? 1 : 0);
      if (s < best) best = s;
      return;
    }
    const suited = i < 27;
    const pos = i % 9;
    // triplet
    if (c[i]! >= 3) {
      c[i]! -= 3;
      dfs(i, m + 1, t, pair);
      c[i]! += 3;
    }
    // run
    if (suited && pos <= 6 && c[i + 1]! > 0 && c[i + 2]! > 0) {
      c[i]!--, c[i + 1]!--, c[i + 2]!--;
      dfs(i, m + 1, t, pair);
      c[i]!++, c[i + 1]!++, c[i + 2]!++;
    }
    // pair: as head, or as a partial set
    if (c[i]! >= 2) {
      c[i]! -= 2;
      if (!pair) dfs(i, m, t, true);
      dfs(i, m, t + 1, pair);
      c[i]! += 2;
    }
    // two-tile partials: ryanmen/penchan, kanchan
    if (suited && pos <= 7 && c[i + 1]! > 0) {
      c[i]!--, c[i + 1]!--;
      dfs(i, m, t + 1, pair);
      c[i]!++, c[i + 1]!++;
    }
    if (suited && pos <= 6 && c[i + 2]! > 0) {
      c[i]!--, c[i + 2]!--;
      dfs(i, m, t + 1, pair);
      c[i]!++, c[i + 2]!++;
    }
    // leave one copy of this tile as a floater
    c[i]!--;
    dfs(i, m, t, pair);
    c[i]!++;
  };
  dfs(0, 0, 0, false);
  return best;
}

export function chiitoiShanten(counts: number[]): number {
  let pairs = 0;
  let kinds = 0;
  for (const n of counts) {
    if (n >= 1) kinds++;
    if (n >= 2) pairs++;
  }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

export function kokushiShanten(counts: number[]): number {
  let kinds = 0;
  let pair = false;
  for (const k of TERMINAL_HONOR_KINDS) {
    if (counts[k]! >= 1) kinds++;
    if (counts[k]! >= 2) pair = true;
  }
  return 13 - kinds - (pair ? 1 : 0);
}

export interface ShantenResult {
  shanten: number;
  standard: number;
  chiitoi?: number;
  kokushi?: number;
}

/** Shanten of a concealed hand with `melds` called sets (chiitoi/kokushi only when closed). */
export function shanten(counts: number[], melds = 0): ShantenResult {
  const standard = standardShanten(counts, melds);
  if (melds > 0) return { shanten: standard, standard };
  const chiitoi = chiitoiShanten(counts);
  const kokushi = kokushiShanten(counts);
  return { shanten: Math.min(standard, chiitoi, kokushi), standard, chiitoi, kokushi };
}

export interface Acceptance {
  /** Tile kinds that lower shanten, as representative tiles. */
  tiles: Tile[];
  /** Copies left of those kinds (4 − visible to the player). */
  count: number;
  /** Raw count assuming nothing else is visible (4 per kind minus own hand). */
  rawCount: number;
}

/**
 * Tiles that would lower the shanten of a 3n+1 hand. `visible` (34 counts, including the hand itself) sets how many
 * copies are still live; omit it to count only the hand.
 */
export function ukeire(counts: number[], melds = 0, visible?: number[]): Acceptance {
  const base = shanten(counts, melds).shanten;
  const tiles: Tile[] = [];
  let count = 0;
  let rawCount = 0;
  for (let k = 0; k < 34; k++) {
    if (counts[k]! >= 4) continue;
    counts[k]!++;
    const s = shanten(counts, melds).shanten;
    counts[k]!--;
    if (s < base) {
      tiles.push(fromKind(k));
      count += Math.max(0, 4 - (visible ? visible[k]! : counts[k]!));
      rawCount += 4 - counts[k]!;
    }
  }
  return { tiles, count, rawCount };
}

export interface DiscardOption {
  discard: Tile;
  shanten: number;
  acceptance: Acceptance;
}

/**
 * For a 3n+2 hand: every distinct discard with resulting shanten and acceptance, best first
 * (lower shanten, then more live tiles). The efficiency table of Riichi-Trainer, in spirit.
 */
export function efficiency(hand: Tile[], melds = 0, visible?: number[]): DiscardOption[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of hand) counts[kind(t)]!++;
  const seen = new Set<number>();
  const out: DiscardOption[] = [];
  for (const t of hand) {
    const k = kind(t);
    if (seen.has(k)) continue;
    seen.add(k);
    counts[k]!--;
    out.push({ discard: t, shanten: shanten(counts, melds).shanten, acceptance: ukeire(counts, melds, visible) });
    counts[k]!++;
  }
  return out.sort((a, b) => a.shanten - b.shanten || b.acceptance.count - a.acceptance.count);
}
