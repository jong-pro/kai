/**
 * Open riichi (D-025): the waits readable from the tiles a player showed with the declaration. The shown tiles are
 * either the whole hand or just the shape that holds the wait, so a tile is a wait when it completes that shape:
 * the shown tiles plus it form sets and at most one pair (with 3n+2 tiles, a complete hand, chiitoitsu and kokushi
 * included when nothing was called).
 */
import { shanten, standardShanten } from "./shanten.ts";
import { fromKind, toCounts, type Tile } from "./tiles.ts";

/** Kinds (0–33) that complete the shown tiles, as representative tiles; empty when the shape can't wait. */
export function openRiichiWaits(shown: Tile[], melds = 0): Tile[] {
  const base = toCounts(shown);
  const size = shown.length + 1;
  const waits: Tile[] = [];
  for (let k = 0; k < 34; k++) {
    if (base[k]! >= 4) continue;
    const c = [...base];
    c[k]!++;
    if (completes(c, size, melds)) waits.push(fromKind(k));
  }
  return waits;
}

function completes(c: number[], size: number, melds: number): boolean {
  if (size % 3 === 2) {
    // Sets plus one pair: count the missing sets as fixed melds, so -1 shanten means exactly that.
    const fixed = 4 - (size - 2) / 3;
    if (fixed < 0) return false;
    return fixed === 0 && melds === 0 ? shanten(c, 0).shanten === -1 : standardShanten(c, fixed) === -1;
  }
  if (size % 3 === 0) {
    // Sets only (e.g. 34567s + 2s): add a pair of an unused honor so the standard form applies.
    const free = c.findIndex((x, k) => k >= 27 && x === 0);
    if (free < 0) return false;
    const d = [...c];
    d[free] = 2;
    return standardShanten(d, 4 - size / 3) === -1;
  }
  return false;
}
