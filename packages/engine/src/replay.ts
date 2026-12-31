/**
 * Replay a round's event stream into table states, and locate decision points ("R2 E2-0, seat 2, turn 12,
 * after the discard"). A *turn* is the seat's own count of draws and calls in the round, 1-based (calls and rinshan
 * draws count), matching the turn numbers in data/reviews.
 */
import type { Event, GameLog, Round } from "./log.ts";
import { isFlower, kind, removeTile, UNKNOWN, type Tile } from "./tiles.ts";

export interface PondTile {
  tile: Tile;
  /** Null when not known whether it was the tile just drawn. */
  tsumogiri: boolean | null;
  /** The riichi declaration tile. */
  riichi: boolean;
  /** Taken by another player's call (shown greyed in a pond, not counted twice). */
  called: boolean;
  /** Global discard order within the round, 1-based. */
  seq: number;
}

export interface Meld {
  kind: "chi" | "pon" | "daiminkan" | "ankan" | "kakan" | "kita";
  tiles: Tile[];
  called?: Tile;
  from?: number;
}

export interface RiichiInfo {
  /** `seq` of the declaration discard. */
  seq: number;
  tile: Tile;
  ippatsu: boolean;
  /** False until the declaration discard passes without ron. */
  accepted: boolean;
  /** Open riichi (D-025): the tiles shown, visible to everyone. */
  open?: Tile[];
}

export interface TableState {
  players: 3 | 4;
  roundIndex: number;
  round: number;
  honba: number;
  sticks: number;
  dealer: number;
  scores: number[];
  hands: Tile[][];
  ponds: PondTile[][];
  melds: Meld[][];
  doraIndicators: Tile[];
  riichi: (RiichiInfo | null)[];
  /** Own turn count per seat. */
  turns: number[];
  /** Number of discards so far. */
  seq: number;
  /** `seq` at each call, kan or kita (they break ippatsu and first-turn yaku). */
  interruptions: number[];
  /** The most recent draw, if the last event was a draw; `rinshan` when it replaced a kan or kita. */
  drawn?: { seat: number; tile: Tile; rinshan: boolean };
  /** Draws left in the live wall (70 in 4p, 55 in sanma at the start; 4 more with flowers). */
  wallLeft: number;
  /** What this table sets aside as a nukidora. */
  nuki: "north" | "flower";
  /** Kinds that are yakuhai for every player this round, dragons aside: the round wind, unless the log's rules differ. */
  yakuhai: number[];
  /** The last event was a kan or kita by this seat (its next draw is a replacement). */
  pendingRinshan?: number;
  /** The last event was a kakan (a ron now is chankan). */
  lastKakan?: { seat: number; tile: Tile };
  /** Index into round.events of the last applied event (-1 = start). */
  eventIndex: number;
  /** Per seat: the table ruled the hand dead (a `deadHand` event). */
  dead: boolean[];
  /** The seat that drew or called and hasn't discarded yet: its hand holds one tile more than between turns. */
  holding?: number;
}

export function roundName(round: number): string {
  return `${"ESWN"[Math.floor(round / 4)]}${(round % 4) + 1}`;
}

export function parseRoundName(name: string): number {
  const w = "ESWN".indexOf(name[0]!.toUpperCase());
  const n = Number(name.slice(1));
  if (w < 0 || !(n >= 1 && n <= 4)) throw new Error(`bad round name ${name}`);
  return w * 4 + n - 1;
}

export function initialState(log: GameLog, roundIndex: number): TableState {
  const r = log.rounds[roundIndex];
  if (!r) throw new Error(`no round ${roundIndex}`);
  const n = log.players;
  return {
    players: n,
    roundIndex,
    round: r.round,
    honba: r.honba,
    sticks: r.sticks,
    dealer: r.dealer,
    scores: [...r.scores],
    hands: r.haipai.map((h) => [...h]),
    ponds: Array.from({ length: n }, () => []),
    melds: Array.from({ length: n }, () => []),
    doraIndicators: [...r.doraIndicators],
    riichi: new Array(n).fill(null),
    turns: new Array<number>(n).fill(0),
    seq: 0,
    interruptions: [],
    eventIndex: -1,
    wallLeft: (n === 4 ? 70 : 55) + (log.nukidora === "flower" ? 4 : 0),
    nuki: log.nukidora ?? "north",
    yakuhai: log.yakuhai?.[(["E", "S", "W", "N"] as const)[Math.floor(r.round / 4) % 4]!]?.map(kind) ?? [27 + Math.floor(r.round / 4)],
    dead: new Array<boolean>(n).fill(false),
  };
}

/** Apply one event in place. */
export function apply(s: TableState, e: Event): void {
  s.eventIndex++;
  // A round's result leaves the table as it was at the win (drawn tile, rinshan and chankan flags intact).
  if (e.type === "agari" || e.type === "ryuukyoku") return;
  if (e.type === "deadHand") {
    s.dead[e.seat] = true;
    return;
  }
  if (e.type === "penalty") {
    e.deltas.forEach((d, i) => (s.scores[i] = s.scores[i]! + d));
    return;
  }
  if (e.type === "show") {
    show(s.hands[e.seat]!, e.tiles);
    return;
  }
  const drawnBefore = s.drawn;
  s.drawn = undefined;
  const rinshan = e.type === "draw" && (e.rinshan ?? s.pendingRinshan === e.seat);
  // A dora flip between a kan and its replacement draw doesn't break the link.
  const rinshanSeatBeforeDora = s.pendingRinshan;
  const lastKakanBeforeDora = s.lastKakan;
  s.pendingRinshan = undefined;
  s.lastKakan = undefined;
  const breakIppatsu = () => {
    for (const r of s.riichi) if (r) r.ippatsu = false;
    s.interruptions.push(s.seq);
  };
  switch (e.type) {
    case "draw":
      s.hands[e.seat]!.push(e.tile);
      s.holding = e.seat;
      s.turns[e.seat]!++;
      s.wallLeft--;
      s.drawn = { seat: e.seat, tile: e.tile, rinshan };
      break;
    case "discard": {
      // A tsumogiri of a tile drawn unseen: the unseen tile was this one (not a copy the hand is known to hold).
      const unseenDraw = e.tsumogiri === true && drawnBefore?.seat === e.seat && drawnBefore.tile === UNKNOWN;
      removeTile(s.hands[e.seat]!, unseenDraw ? UNKNOWN : e.tile);
      if (s.holding === e.seat) s.holding = undefined;
      s.seq++;
      const own = s.riichi[e.seat];
      if (own && own.seq < s.seq) own.ippatsu = false;
      s.ponds[e.seat]!.push({ tile: e.tile, tsumogiri: e.tsumogiri, riichi: e.riichi, called: false, seq: s.seq });
      if (e.riichi) s.riichi[e.seat] = { seq: s.seq, tile: e.tile, ippatsu: true, accepted: false, ...(e.open ? { open: [...e.open] } : {}) };
      break;
    }
    case "riichiAccepted": {
      const r = s.riichi[e.seat];
      if (r) r.accepted = true;
      s.scores[e.seat]! -= 1000;
      s.sticks++;
      break;
    }
    case "call": {
      for (const t of e.own) removeTile(s.hands[e.seat]!, t);
      const pond = s.ponds[e.from]!;
      const last = pond[pond.length - 1];
      if (last && kind(last.tile) === kind(e.called)) last.called = true;
      s.melds[e.seat]!.push({ kind: e.kind, tiles: [...e.own, e.called], called: e.called, from: e.from });
      s.holding = e.seat;
      s.turns[e.seat]!++;
      if (e.kind === "daiminkan") s.pendingRinshan = e.seat;
      breakIppatsu();
      break;
    }
    case "kan":
      if (e.kind === "ankan") {
        for (const t of e.tiles) removeTile(s.hands[e.seat]!, t);
        s.melds[e.seat]!.push({ kind: "ankan", tiles: [...e.tiles] });
      } else {
        removeTile(s.hands[e.seat]!, e.added!);
        const pon = s.melds[e.seat]!.find((m) => m.kind === "pon" && kind(m.tiles[0]!) === kind(e.added!));
        if (pon) {
          pon.kind = "kakan";
          pon.tiles.push(e.added!);
        } else {
          s.melds[e.seat]!.push({ kind: "kakan", tiles: [...e.tiles] });
        }
        s.lastKakan = { seat: e.seat, tile: e.added! };
      }
      s.pendingRinshan = e.seat;
      breakIppatsu();
      break;
    case "kita":
      removeTile(s.hands[e.seat]!, e.tile);
      s.melds[e.seat]!.push({ kind: "kita", tiles: [e.tile] });
      s.pendingRinshan = e.seat;
      // Tenhou sanma treats kita like a call: it breaks ippatsu (verified against Tenhou's scoring).
      breakIppatsu();
      break;
    case "dora":
      s.doraIndicators.push(e.indicator);
      if (s.pendingRinshan === undefined && rinshanSeatBeforeDora !== undefined) s.pendingRinshan = rinshanSeatBeforeDora;
      if (lastKakanBeforeDora) s.lastKakan = lastKakanBeforeDora;
      break;
  }
}

/** Yield the state after every event of a round (the same object, mutated: clone what you keep). */
export function* walk(log: GameLog, roundIndex: number): Generator<{ state: TableState; event: Event }> {
  const state = initialState(log, roundIndex);
  for (const event of log.rounds[roundIndex]!.events) {
    apply(state, event);
    yield { state, event };
  }
}

export type Phase = "pre-draw" | "call-chance" | "decision" | "after-discard";

export interface PositionRef {
  /** Round name ("E2") or round index into log.rounds. */
  round: string | number;
  honba?: number;
  seat: number;
  turn: number;
  phase: Phase;
}

export function findRoundIndex(log: GameLog, round: string | number, honba = 0): number {
  if (typeof round === "number") return round;
  const r = parseRoundName(round);
  const i = log.rounds.findIndex((x: Round) => x.round === r && x.honba === honba);
  if (i < 0) throw new Error(`round ${round}-${honba} not in log`);
  return i;
}

/**
 * The table at a decision point. `pre-draw`/`call-chance`: just before the seat's `turn`-th draw or call.
 * `decision`: right after it. `after-discard`: right after the discard that ends that turn.
 */
export function positionAt(log: GameLog, ref: PositionRef): TableState {
  const ri = findRoundIndex(log, ref.round, ref.honba);
  const s = initialState(log, ri);
  const events = log.rounds[ri]!.events;
  const takesTurn = (e: Event) => (e.type === "draw" || e.type === "call") && e.seat === ref.seat;
  for (const e of events) {
    if ((ref.phase === "pre-draw" || ref.phase === "call-chance") && takesTurn(e) && s.turns[ref.seat] === ref.turn - 1) {
      return structuredClone(s);
    }
    apply(s, e);
    if (ref.phase === "decision" && takesTurn(e) && s.turns[ref.seat] === ref.turn) return structuredClone(s);
    if (ref.phase === "after-discard" && e.type === "discard" && e.seat === ref.seat && s.turns[ref.seat] === ref.turn) {
      return structuredClone(s);
    }
  }
  throw new Error(`position not reached: ${JSON.stringify(ref)}`);
}

/** Turn unknown tiles of `hand` into `tiles`. Tiles the hand already shows count toward them; throws if too few
 * unknown tiles are left for the rest. */
export function show(hand: Tile[], tiles: Tile[]): void {
  const known = hand.filter((t) => t !== UNKNOWN);
  for (const t of tiles) {
    if (t === UNKNOWN) continue;
    const i = known.indexOf(t) >= 0 ? known.indexOf(t) : known.findIndex((x) => kind(x) === kind(t));
    if (i >= 0) {
      known.splice(i, 1);
      continue;
    }
    const u = hand.indexOf(UNKNOWN);
    if (u < 0) throw new Error(`can't show ${t}: no unseen tile left in the hand`);
    hand[u] = t;
  }
}

/** True when any tile of the seat's hand is unknown. */
export function handUnknown(s: TableState, seat: number): boolean {
  return s.hands[seat]!.includes(UNKNOWN);
}

/**
 * Shouhai or taahai: the seat's concealed tiles against what its melds allow (13 − 3 per meld between turns, one more
 * while it holds a drawn or called tile). Undefined when the count is right.
 */
export function handCountIssue(s: TableState, seat: number): { count: number; expected: number; kind: "shouhai" | "taahai" } | undefined {
  const melds = s.melds[seat]!.filter((m) => m.kind !== "kita").length;
  const holding = s.holding === seat && s.pendingRinshan !== seat ? 1 : 0;
  const expected = 13 - 3 * melds + holding;
  const count = s.hands[seat]!.length;
  if (count === expected) return undefined;
  return { count, expected, kind: count < expected ? "shouhai" : "taahai" };
}

/** Whether the engine's hand calculators (shanten, efficiency, value, call chances) can read this hand: every tile
 * known, the count right, and not ruled dead. */
export function handReadable(s: TableState, seat: number): boolean {
  return !s.dead[seat] && !handUnknown(s, seat) && !handCountIssue(s, seat);
}

/** Copies of each kind (34 slots) visible to `seat`: own hand, all ponds (called tiles once), all melds, dora indicators.
 * Unknown tiles and flowers aren't counted. */
export function visibleCounts(s: TableState, seat: number): number[] {
  const c = new Array<number>(34).fill(0);
  const add = (t: Tile) => {
    if (t !== UNKNOWN && !isFlower(t)) c[kind(t)]!++;
  };
  s.hands[seat]!.forEach(add);
  for (const pond of s.ponds) for (const d of pond) if (!d.called) add(d.tile);
  for (const melds of s.melds) for (const m of melds) m.tiles.forEach(add);
  s.doraIndicators.forEach(add);
  return c;
}
