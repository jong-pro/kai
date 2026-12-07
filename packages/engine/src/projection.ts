/**
 * Hand-value projection for the value widget: what a hand is worth at tenpai, dama and with riichi, from the
 * position at a decision. Uses the table's dora, the player's seat and dealer status; ura dora and ippatsu are not
 * counted (they can only add).
 */
import { baseContext } from "./context.ts";
import { visibleCounts, type TableState } from "./replay.ts";
import { shanten } from "./shanten.ts";
import { fromKind, kind, toCounts, type Tile } from "./tiles.ts";
import { waitValues, type HandValue } from "./value.ts";

export interface WaitValue {
  tile: Tile;
  /** Copies not visible to the player. */
  live: number;
  dama: { ron: HandValue | null; tsumo: HandValue | null };
  /** With riichi declared now (absent when riichi isn't possible; equal to dama when already in riichi). */
  riichi?: { ron: HandValue | null; tsumo: HandValue | null };
}

export interface TenpaiOption {
  /** The cut that leaves this tenpai (absent for a 13-tile hand that already is tenpai). */
  discard?: Tile;
  waits: WaitValue[];
  /** Live copies of all waits. */
  live: number;
  /** A wait is in the player's own pond: no ron. */
  furiten: boolean;
}

export interface ValueContext {
  dealer: boolean;
  /** Riichi can still be declared (closed hand, not already in riichi). */
  canRiichi: boolean;
  inRiichi: boolean;
}

export function valueContext(s: TableState, seat: number): ValueContext {
  const closed = s.melds[seat]!.every((m) => m.kind === "ankan" || m.kind === "kita");
  const inRiichi = Boolean(s.riichi[seat]);
  return { dealer: seat === s.dealer, canRiichi: closed && !inRiichi, inRiichi };
}

const meldCount = (s: TableState, seat: number) => s.melds[seat]!.filter((m) => m.kind !== "kita").length;

/** Waits and their values for a 13-tile (3n+1) tenpai hand, or undefined if it isn't tenpai. */
function optionFor(s: TableState, seat: number, hand13: Tile[], visible: number[], discard?: Tile): TenpaiOption | undefined {
  if (shanten(toCounts(hand13), meldCount(s, seat)).shanten !== 0) return undefined;
  const base = baseContext(s, seat);
  const vc = valueContext(s, seat);
  // Ippatsu and double riichi depend on what happens next; leave them out of a projection.
  const dama = { ...base, ippatsu: false };
  const riichi = { ...base, riichi: true, ippatsu: false, doubleRiichi: false };
  const damaVals = waitValues(dama, hand13);
  const riichiVals = vc.canRiichi ? waitValues(riichi, hand13) : undefined;
  const pond = new Set(s.ponds[seat]!.map((d) => kind(d.tile)));
  if (discard !== undefined) pond.add(kind(discard));
  const riichiOf = (t: Tile) => {
    const r = riichiVals?.find((x) => x.tile === t);
    return r ? { ron: r.ron, tsumo: r.tsumo } : undefined;
  };
  const waits: WaitValue[] = damaVals.map((w) => ({
    tile: w.tile,
    live: Math.max(0, 4 - visible[kind(w.tile)]!),
    dama: { ron: w.ron, tsumo: w.tsumo },
    riichi: riichiOf(w.tile) ?? (vc.inRiichi ? { ron: w.ron, tsumo: w.tsumo } : undefined),
  }));
  return {
    discard,
    waits,
    live: waits.reduce((n, w) => n + w.live, 0),
    furiten: waits.some((w) => pond.has(kind(w.tile))),
  };
}

/** Distinct tiles of a hand (red fives kept apart from plain ones). */
function distinct(hand: Tile[]): Tile[] {
  return [...new Set(hand)].sort((a, b) => kind(a) - kind(b) || a - b);
}

/**
 * Tenpai options at this position: for a 3n+2 hand, every cut that leaves tenpai; for a 3n+1 hand, the hand itself
 * if it is tenpai.
 */
export function tenpaiOptions(s: TableState, seat: number, hand: Tile[] = s.hands[seat]!): TenpaiOption[] {
  const visible = visibleCounts(s, seat);
  if (hand.length % 3 === 1) {
    const o = optionFor(s, seat, hand, visible);
    return o ? [o] : [];
  }
  const out: TenpaiOption[] = [];
  for (const t of distinct(hand)) {
    const rest = [...hand];
    rest.splice(rest.indexOf(t), 1);
    const o = optionFor(s, seat, rest, visible, t);
    if (o) out.push(o);
  }
  return out;
}

export interface OutProjection {
  /** The tile drawn (or called) that allows tenpai. */
  draw: Tile;
  /** Live copies of it. */
  live: number;
  /** The best tenpai after drawing it: most live waits, then the highest riichi (or dama) ron value. */
  best: TenpaiOption;
}

/** Ron value used to rank options: riichi when possible, else dama; tsumo when ron has no yaku. */
export function headlineValue(w: WaitValue): number {
  const v = w.riichi ?? w.dama;
  return v.ron?.points ?? v.tsumo?.points ?? 0;
}

/** For a 13-tile 1-shanten hand: each tile that brings tenpai, and the best tenpai it allows. */
export function projectOuts(s: TableState, seat: number, hand13: Tile[]): OutProjection[] {
  const melds = meldCount(s, seat);
  const counts = toCounts(hand13);
  if (shanten(counts, melds).shanten !== 1) return [];
  const visible = visibleCounts(s, seat);
  const out: OutProjection[] = [];
  for (let k = 0; k < 34; k++) {
    if (counts[k]! >= 4) continue;
    counts[k]!++;
    const improves = shanten(counts, melds).shanten === 0;
    counts[k]!--;
    if (!improves) continue;
    const draw = fromKind(k);
    const live = Math.max(0, 4 - visible[k]!);
    const seen = [...visible];
    seen[k]!++;
    const options = tenpaiOptionsWithVisible(s, seat, [...hand13, draw], seen);
    if (!options.length) continue;
    const score = (o: TenpaiOption) => o.live * 1e6 + Math.max(0, ...o.waits.map(headlineValue));
    out.push({ draw, live, best: options.reduce((a, b) => (score(b) > score(a) ? b : a)) });
  }
  return out;
}

function tenpaiOptionsWithVisible(s: TableState, seat: number, hand14: Tile[], visible: number[]): TenpaiOption[] {
  const out: TenpaiOption[] = [];
  for (const t of distinct(hand14)) {
    const rest = [...hand14];
    rest.splice(rest.indexOf(t), 1);
    const o = optionFor(s, seat, rest, visible, t);
    if (o) out.push(o);
  }
  return out;
}
