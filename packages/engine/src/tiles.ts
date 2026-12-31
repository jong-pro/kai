/**
 * Tiles use tenhou.net/6 codes: 11–19 man, 21–29 pin, 31–39 sou, 41–47 honors (E S W N Wh Gr Rd),
 * 51/52/53 red 5m/5p/5s. Kai's own codes: 54 the shiro pocchi, 61–64 the flowers. A tile's *kind* (0–33, 34 for any
 * flower) ignores red, and takes the shiro pocchi for a White.
 */
export type Tile = number;

/**
 * A tile nobody saw (`?` in a kai-log, native-log.md): in a hand, a draw, a dora indicator. It has no kind, so
 * counting skips it (`toCounts`), and a known tile taken from a hand that doesn't show it uses one up (`removeTile`).
 */
export const UNKNOWN: Tile = 99;

export const NORTH: Tile = 44;

/**
 * The flowers (`1f`–`4f` in a kai-log: spring, summer, autumn, winter; D-039), set aside as nukidora where the table plays
 * with them. All four are one kind. They fit no set, pair or yaku, so the 34-slot counts skip them.
 */
export const FLOWERS: Tile[] = [61, 62, 63, 64];
export const isFlower = (t: Tile | undefined): boolean => t !== undefined && t > 60 && t < 65;

/** The shiro pocchi (`0z`, D-040): a White with a dot, in place of one of the four. Drawn in riichi, it is any tile. */
export const POCCHI: Tile = 54;

export function isUnknown(t: Tile): boolean {
  return t === UNKNOWN;
}

export const HONOR_NAMES = ["E", "S", "W", "N", "Wh", "Gr", "Rd"] as const;

/** Red fives → plain fives, the shiro pocchi → White; everything else unchanged. */
export function norm(t: Tile): Tile {
  return t === 51 ? 15 : t === 52 ? 25 : t === 53 ? 35 : t === POCCHI ? 45 : t;
}

export function isRed(t: Tile): boolean {
  return t === 51 || t === 52 || t === 53;
}

/** 0–33: 0–8 man, 9–17 pin, 18–26 sou, 27–33 honors; 34 for a flower; -1 for an unknown tile, so it matches no kind. */
export function kind(t: Tile): number {
  if (t === UNKNOWN) return -1;
  if (isFlower(t)) return 34;
  const n = norm(t);
  const suit = Math.floor(n / 10) - 1;
  const num = n % 10;
  return suit < 3 ? suit * 9 + num - 1 : 27 + num - 1;
}

export function fromKind(k: number): Tile {
  return k < 27 ? (Math.floor(k / 9) + 1) * 10 + (k % 9) + 1 : 41 + k - 27;
}

export function isHonor(t: Tile): boolean {
  return norm(t) > 40 && !isFlower(t);
}

/** Suit index 0 man, 1 pin, 2 sou, 3 honor. */
export function suit(t: Tile): number {
  return Math.floor(norm(t) / 10) - 1;
}

/** Number 1–9 for suited tiles, 1–7 for honors. */
export function num(t: Tile): number {
  return norm(t) % 10;
}

export function isTerminalOrHonor(t: Tile): boolean {
  return isHonor(t) || num(t) === 1 || num(t) === 9;
}

/** "5m", "0p" (red), "E", "Wh", "0z" (the shiro pocchi), "1f" (a flower). */
export function tileName(t: Tile): string {
  if (t === UNKNOWN) return "?";
  if (t === POCCHI) return "0z";
  if (isFlower(t)) return `${t % 10}f`;
  if (isHonor(t)) return HONOR_NAMES[num(t) - 1]!;
  return `${isRed(t) ? 0 : num(t)}${"mps"[suit(t)]}`;
}

/** Parse "123m 0p 45s 11z" style notation (z: 1–7 = E S W N Wh Gr Rd; 0 = red five). */
export function parseTiles(text: string): Tile[] {
  const out: Tile[] = [];
  for (const [, digits, s] of text.matchAll(/([0-9]+)([mpsz])/g)) {
    const base = { m: 10, p: 20, s: 30, z: 40 }[s as "m" | "p" | "s" | "z"];
    for (const d of digits!) {
      const n = Number(d);
      out.push(n === 0 ? ({ m: 51, p: 52, s: 53 } as Record<string, number>)[s!]! : base + n);
    }
  }
  return out;
}

/** Compact notation, sorted: "2334m 1356p 789s 11z". */
export function formatTiles(tiles: Tile[]): string {
  const groups: Record<string, string[]> = { m: [], p: [], s: [], z: [], f: [] };
  const unknown = tiles.filter(isUnknown).length;
  for (const t of tiles.filter((x) => !isUnknown(x)).sort((a, b) => kind(a) - kind(b) || a - b)) {
    const key = isFlower(t) ? "f" : isHonor(t) ? "z" : "mps"[suit(t)]!;
    groups[key]!.push(isFlower(t) ? String(t % 10) : isRed(t) || t === POCCHI ? "0" : String(num(t)));
  }
  return (["m", "p", "s", "z", "f"] as const)
    .filter((k) => groups[k]!.length)
    .map((k) => groups[k]!.join("") + k)
    .concat(unknown ? ["?".repeat(unknown)] : [])
    .join(" ");
}

/** The dora tile indicated by an indicator. */
export function doraOf(indicator: Tile): Tile {
  if (indicator === UNKNOWN || isFlower(indicator)) return indicator; // a flower points to flowers
  const t = norm(indicator);
  if (t > 40) {
    const n = t % 10;
    return n <= 4 ? 40 + (n === 4 ? 1 : n + 1) : 40 + (n === 7 ? 5 : n + 1);
  }
  return Math.floor(t / 10) * 10 + (t % 10 === 9 ? 1 : (t % 10) + 1);
}

/** Count tiles by kind (34 slots); unknown tiles and flowers are skipped. */
export function toCounts(tiles: Iterable<Tile>): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) if (t !== UNKNOWN && !isFlower(t)) c[kind(t)]!++;
  return c;
}

/**
 * Remove one copy of `t` (exact red/non-red match preferred, else same kind, else an unknown tile, which it turns
 * out to have been). Throws if none of these is there.
 */
export function removeTile(hand: Tile[], t: Tile): void {
  let i = hand.indexOf(t);
  if (i < 0 && t !== UNKNOWN) i = hand.findIndex((x) => x !== UNKNOWN && kind(x) === kind(t));
  if (i < 0) i = hand.indexOf(UNKNOWN);
  if (i < 0) throw new Error(`tile ${tileName(t)} not in hand ${formatTiles(hand)}`);
  hand.splice(i, 1);
}
