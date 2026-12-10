/**
 * Danger facts per tile × opponent (docs/design/danger.md): the orthodox reading a book teaches — genbutsu,
 * suji per side (with the riichi-tile exception), kabe / one-chance per side, honors by copies seen and yakuhai,
 * dora proximity — plus where the tile falls on each book's scale. Facts only: no verdicts.
 */
import { relative } from "./log.ts";
import { openRiichiWaits } from "./openriichi.ts";
import { visibleCounts, type TableState } from "./replay.ts";
import { doraOf, isHonor, kind, norm, num, tileName, type Tile } from "./tiles.ts";

export type SideState = "suji" | "suji-of-riichi-tile" | "no-chance" | "one-chance" | "open";

export interface SideFact {
  side: "low" | "high";
  /** The ryanmen shape that would wait on this tile from this side, e.g. "34m" for 5m low side. */
  shape: string;
  state: SideState;
  /** Copies visible of the scarcer tile of the shape (kabe when 4). */
  shapeVisible: number;
}

export type Category =
  | "genbutsu"
  | "honor"
  | "honor-tanki-only"
  | "suji"
  | "nakasuji"
  | "no-chance"
  | "half-suji"
  | "non-suji";

export interface DangerFact {
  tile: Tile;
  opponent: number;
  relative: ReturnType<typeof relative>;
  /** Other copies of this kind visible to the player (excluding the one in hand being considered). */
  copiesSeen: number;
  /** No copy of this kind has been discarded by anyone yet (called discards count): cutting it would be its first. */
  fresh: boolean;
  genbutsu?: "pond" | "passed-after-riichi";
  category: Category;
  sides: SideFact[];
  oneChanceSides: number;
  yakuhaiForOpponent?: boolean;
  dora?: "dora" | "near-dora";
  /** Riichi Mahjong Strategy p.128 base deal-in % against a riichi, when the category maps to a row. */
  rms?: { key: string; percent: number };
  /** RiichiBook I §8.2.4 rank (100% genbutsu, AAA … D), when the category maps. */
  riichibook?: string;
  /** Against an open riichi (D-025) the wait is known from the shown tiles: this tile wins for them, or doesn't. */
  openRiichi?: "wait" | "not-wait";
  notes: string[];
}

/** RMS p.128, deal-in % against riichi (base rates before modifiers). */
export const RMS_PERCENT: Record<string, number> = {
  genbutsu: 0,
  "honor-tanki-only": 0.9,
  "suji-19": 2.9,
  honor: 3.4,
  "suji-28": 4.8,
  "suji-37": 5.5,
  "nosuji-19": 6.3,
  "halfsuji-456": 7.0,
  "nosuji-28": 7.0,
  "nosuji-37": 7.1,
  "nosuji-456": 12.3,
};

const SUIT = "mps";

function group(n: number): "19" | "28" | "37" | "456" {
  return n === 1 || n === 9 ? "19" : n === 2 || n === 8 ? "28" : n === 3 || n === 7 ? "37" : "456";
}

/** Seats whose pond and post-riichi passes make `t` safe against `opp`. */
function safeKinds(s: TableState, opp: number): { pond: Set<number>; passed: Set<number> } {
  const pond = new Set(s.ponds[opp]!.map((d) => kind(d.tile)));
  const passed = new Set<number>();
  const r = s.riichi[opp];
  if (r) for (const p of s.ponds) for (const d of p) if (d.seq > r.seq) passed.add(kind(d.tile));
  return { pond, passed };
}

function isYakuhaiFor(s: TableState, opp: number, t: Tile): boolean {
  const k = kind(t);
  if (k >= 31) return true; // dragons
  const roundWind = 27 + Math.floor(s.round / 4);
  const seatWind = 27 + ((opp - s.dealer + s.players) % s.players);
  return k === roundWind || k === seatWind;
}

export function dangerFact(s: TableState, me: number, opp: number, tile: Tile, visible = visibleCounts(s, me)): DangerFact {
  const k = kind(tile);
  const copiesSeen = visible[k]! - 1;
  const base = {
    tile,
    opponent: opp,
    relative: relative(me, opp, s.players),
    copiesSeen,
    fresh: !s.ponds.some((p) => p.some((x) => kind(x.tile) === k)),
    sides: [] as SideFact[],
    oneChanceSides: 0,
    notes: [] as string[],
  };
  if (base.fresh) base.notes.push("fresh: nobody has cut one yet");
  const d = doraProximity(s, tile);
  if (d) base.notes.push(d === "dora" ? "dora: ~1–2 ranks more dangerous (RMS)" : "next to dora: ~1 rank more dangerous (RMS)");
  const { pond, passed } = safeKinds(s, opp);
  if (pond.has(k) || passed.has(k)) {
    return {
      ...base,
      dora: d,
      genbutsu: pond.has(k) ? "pond" : "passed-after-riichi",
      category: "genbutsu",
      rms: { key: "genbutsu", percent: 0 },
      riichibook: "100%",
    };
  }
  if (isHonor(tile)) {
    const yakuhai = isYakuhaiFor(s, opp, tile);
    const tankiOnly = copiesSeen >= 3;
    const key = tankiOnly ? "honor-tanki-only" : "honor";
    base.notes.push(
      `${["none seen", "1 seen", "2 seen", "3 seen: tanki only"][Math.min(copiesSeen, 3)]}${yakuhai ? ", yakuhai for them" : ""}`,
    );
    return {
      ...base,
      dora: d,
      category: key,
      yakuhaiForOpponent: yakuhai,
      rms: { key, percent: RMS_PERCENT[key]! },
      riichibook: ["B", "A", "AA", "AAA"][Math.min(copiesSeen, 3)],
    };
  }

  const n = num(tile);
  const suitBase = Math.floor(norm(tile) / 10) * 10;
  const riichiTile = s.riichi[opp] ? kind(s.riichi[opp]!.tile) : undefined;
  const sides: SideFact[] = [];
  for (const [side, other, a, b] of [
    ["low", n - 3, n - 2, n - 1],
    ["high", n + 3, n + 1, n + 2],
  ] as const) {
    // Only ryanmen sides: a side whose suji partner is off the board is a penchan, which suji says nothing about.
    if (other < 1 || other > 9) continue;
    const shapeVisible = Math.max(visible[kind(suitBase + a)]!, visible[kind(suitBase + b)]!);
    const otherKind = kind(suitBase + other);
    const suji = pond.has(otherKind) || passed.has(otherKind);
    const byRiichiTile = suji && otherKind === riichiTile && !inOwnPondBesidesRiichiTile(s, opp, otherKind);
    const state: SideState = byRiichiTile
      ? "suji-of-riichi-tile"
      : suji
        ? "suji"
        : shapeVisible >= 4
          ? "no-chance"
          : shapeVisible === 3
            ? "one-chance"
            : "open";
    sides.push({ side, shape: `${a}${b}${SUIT[suitBase / 10 - 1]}`, state, shapeVisible });
  }
  const blocked = sides.map((x) => x.state === "suji" || x.state === "no-chance");
  const g = group(n);
  let category: Category;
  let key: string;
  if (blocked.length > 0 && blocked.every(Boolean)) {
    const allSuji = sides.every((x) => x.state === "suji");
    category = g === "456" && allSuji ? "nakasuji" : sides.some((x) => x.state === "suji") ? "suji" : "no-chance";
    key = g === "456" ? "suji-37" : `suji-${g}`;
  } else if (blocked.some(Boolean)) {
    category = "half-suji";
    key = g === "456" ? "halfsuji-456" : `nosuji-${g}`;
  } else {
    category = "non-suji";
    key = `nosuji-${g}`;
  }
  const oneChanceSides = sides.filter((x) => x.state === "one-chance").length;
  for (const x of sides) {
    const tag = `${x.side} side (${x.shape})`;
    if (x.state === "suji-of-riichi-tile") base.notes.push(`${tag}: suji only via the riichi tile — counts as non-suji (RiichiBook §8.2.4)`);
    else if (x.state === "suji") base.notes.push(`${tag}: suji`);
    else if (x.state === "no-chance") base.notes.push(`${tag}: no-chance (kabe)`);
    else if (x.state === "one-chance") base.notes.push(`${tag}: one-chance (${x.shapeVisible} of a needed tile visible)`);
    else base.notes.push(`${tag}: open`);
  }
  if (copiesSeen >= 3) base.notes.push("4th copy: no shanpon or tanki-pair wait on it");
  return {
    ...base,
    sides,
    oneChanceSides,
    dora: d,
    category,
    rms: { key, percent: RMS_PERCENT[key]! },
    riichibook: riichibookRank(category, g),
  };
}

/**
 * True if the opponent discarded kind `k` themselves other than as the riichi declaration tile. Another player
 * passing it after riichi doesn't lift the riichi-tile caveat: the caveat is about the shapes the declarer kept
 * around the tile they let go, which a later pass says nothing about.
 */
function inOwnPondBesidesRiichiTile(s: TableState, opp: number, k: number): boolean {
  const r = s.riichi[opp];
  return s.ponds[opp]!.some((d) => kind(d.tile) === k && !(r && d.seq === r.seq));
}

/**
 * RiichiBook I §8.2.4 ladder for number tiles: AAA suji terminal > BBB nakasuji or no-chance > BB+ suji 2/8 >
 * BB− suji 3/7 > CC non-suji terminal > DDD non-suji 2/8 > DD non-suji 3/7 > D non-suji 4-5-6. The book has no
 * half-suji rung; a half-suji tile is still non-suji there. One-chance (BB− early, C late) is left to the caller.
 */
function riichibookRank(c: Category, g: string): string {
  if (c === "suji") return g === "19" ? "AAA" : g === "28" ? "BB+" : g === "37" ? "BB−" : "BBB";
  if (c === "nakasuji" || c === "no-chance") return g === "19" ? "AAA" : "BBB";
  return g === "19" ? "CC" : g === "28" ? "DDD" : g === "37" ? "DD" : "D";
}

export function doraProximity(s: TableState, tile: Tile): "dora" | "near-dora" | undefined {
  const k = kind(tile);
  let near = false;
  for (const ind of s.doraIndicators) {
    const dk = kind(doraOf(ind));
    if (dk === k) return "dora";
    if (k < 27 && dk < 27 && Math.floor(k / 9) === Math.floor(dk / 9) && Math.abs(k - dk) <= 2) near = true;
  }
  return near ? "near-dora" : undefined;
}

export interface DangerTable {
  me: number;
  /** Opponents considered: those in riichi, else everyone. */
  opponents: number[];
  rows: { tile: Tile; name: string; facts: DangerFact[] }[];
}

/** One row per distinct tile in `me`'s hand, facts against each threatening opponent. */
export function dangerTable(s: TableState, me: number, opponents?: number[]): DangerTable {
  const visible = visibleCounts(s, me);
  const others = Array.from({ length: s.players }, (_, i) => i).filter((i) => i !== me);
  const threats = opponents ?? (others.some((o) => s.riichi[o]) ? others.filter((o) => s.riichi[o]) : others);
  const seen = new Set<string>();
  const rows: DangerTable["rows"] = [];
  for (const t of [...s.hands[me]!].sort((a, b) => kind(a) - kind(b) || a - b)) {
    const key = tileName(t);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ tile: t, name: key, facts: threats.map((o) => withOpenRiichi(s, o, dangerFact(s, me, o, t, visible))) });
  }
  return { me, opponents: threats, rows };
}


/** Against an open riichi the shown tiles settle it: mark the fact as a known wait or a known non-wait. */
function withOpenRiichi(s: TableState, opp: number, f: DangerFact): DangerFact {
  const shown = s.riichi[opp]?.open;
  if (!shown) return f;
  const melds = s.melds[opp]!.filter((m) => m.kind !== "kita").length;
  const wait = openRiichiWaits(shown, melds).some((w) => kind(w) === kind(f.tile));
  return {
    ...f,
    openRiichi: wait ? "wait" : "not-wait",
    notes: [wait ? "open riichi: one of their waits (shown tiles)" : "open riichi: not one of their waits (shown tiles)", ...f.notes],
  };
}
