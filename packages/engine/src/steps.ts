/**
 * The viewer's stopping points (reviewer.md, "Stepping"). Each step is a table state that can be shown, linked to and
 * annotated. Order follows Tenhou's viewer: a riichi shows the callout with the tile still in hand, then the tile
 * goes in; the riichi stick appears with the next step; a win shows the callout and the opened hand, then the result.
 *
 * Step ids are stable and readable: "E2-0" is the round start, "E2-0.37" the step for event 37 of that round,
 * "E2-0.37a"/"E2-0.37b" the two halves of a riichi or a win.
 */
import type { Event, GameLog } from "./log.ts";
import { apply, handReadable, initialState, roundName, type TableState } from "./replay.ts";
import { shanten } from "./shanten.ts";
import { isFlower, kind, toCounts, type Tile } from "./tiles.ts";

/** Seats whose closed hand is one tile from complete (tenhou.net/6 logs don't list them). A dead hand is noten; a
 * hand with unknown tiles or the wrong count isn't judged (a kai-log lists tenpai seats itself). */
function tenpaiSeats(s: TableState): number[] {
  return s.hands.flatMap((h, seat) => {
    if (!handReadable(s, seat)) return [];
    const melds = s.melds[seat]!.filter((m) => m.kind !== "kita").length;
    return shanten(toCounts(h), melds).shanten === 0 ? [seat] : [];
  });
}

export type StepKind =
  | "start"
  | "draw"
  | "discard"
  | "riichi"
  | "call"
  | "kan"
  | "kita"
  | "win"
  | "result"
  | "ryuukyoku"
  /** kai-log only: tiles of a hand made known, a hand ruled dead, a penalty, the log stopping before a result. */
  | "show"
  | "deadHand"
  | "penalty"
  | "end";

export type Callout = "Riichi" | "OpenRiichi" | "Chi" | "Pon" | "Kan" | "Kita" | "Flower" | "Ron" | "Tsumo" | "Draw";

export interface Step {
  id: string;
  /** Position in the whole game's step list. */
  index: number;
  roundIndex: number;
  /** Index into the round's events; -1 for the round start. */
  eventIndex: number;
  kind: StepKind;
  /** The acting seat (absent for the round start and exhaustive draws). */
  seat?: number;
  /** The seat's own turn number in the round (draws and calls count), for draw/call/kan/kita/discard/riichi steps. */
  turn?: number;
  callout?: Callout;
  /** The tile this step is about: drawn, discarded, called, kanned, the winning tile. */
  tile?: Tile;
  /**
   * Discard steps: the tile drawn this turn, still held apart when the discard was made (absent after a call). The
   * discard was tsumogiri when it is the same tile; otherwise it came from the hand.
   */
  held?: Tile;
  /** The table at this step (a snapshot; never mutated). */
  state: TableState;
  /** The log event behind this step. */
  event?: Event;
  /** Seats whose hands are shown face up at this step whatever the view setting (winners, tenpai at a draw). */
  reveal: number[];
}

const label = (log: GameLog, ri: number) => {
  const r = log.rounds[ri]!;
  return `${roundName(r.round)}-${r.honba}`;
};

/** All steps of a game, in order. */
export function buildSteps(log: GameLog): Step[] {
  const steps: Step[] = [];
  const push = (s: Omit<Step, "index">) => steps.push({ ...s, index: steps.length });
  // A hand replayed after a chombo repeats its round and honba; the second play's ids get "~2", and so on.
  const seen = new Map<string, number>();
  log.rounds.forEach((round, ri) => {
    const plain = label(log, ri);
    const times = (seen.get(plain) ?? 0) + 1;
    seen.set(plain, times);
    const base = times > 1 ? `${plain}~${times}` : plain;
    const state = initialState(log, ri);
    push({ id: base, roundIndex: ri, eventIndex: -1, kind: "start", state: structuredClone(state), reveal: [] });
    const events = round.events;
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      const id = `${base}.${round.fileIndex?.[i] ?? i}`;
      // Shown with a neighbouring step: a dora flip with the kan or discard before it, the riichi stick with the
      // step after the declaration.
      if (e.type === "dora" || e.type === "riichiAccepted") {
        apply(state, e);
        continue;
      }
      if (e.type === "discard" && e.riichi) {
        push({ id: id + "a", roundIndex: ri, eventIndex: i, kind: "riichi", seat: e.seat, turn: state.turns[e.seat], callout: e.open ? "OpenRiichi" : "Riichi", tile: e.tile, state: structuredClone(state), event: e, reveal: [] });
      }
      const held = e.type === "discard" && state.drawn?.seat === e.seat ? state.drawn.tile : undefined;
      apply(state, e);
      // Dora flips that follow at once belong to this step.
      while (events[i + 1]?.type === "dora") apply(state, events[++i]!);
      const snap = () => structuredClone(state);
      switch (e.type) {
        case "draw":
          push({ id, roundIndex: ri, eventIndex: i, kind: "draw", seat: e.seat, turn: state.turns[e.seat], tile: e.tile, state: snap(), event: e, reveal: [] });
          break;
        case "discard":
          push({ id: e.riichi ? id + "b" : id, roundIndex: ri, eventIndex: i, kind: "discard", seat: e.seat, turn: state.turns[e.seat], tile: e.tile, held, state: snap(), event: e, reveal: [] });
          break;
        case "call":
          push({ id, roundIndex: ri, eventIndex: i, kind: "call", seat: e.seat, turn: state.turns[e.seat], callout: e.kind === "chi" ? "Chi" : e.kind === "pon" ? "Pon" : "Kan", tile: e.called, state: snap(), event: e, reveal: [] });
          break;
        case "kan":
          push({ id, roundIndex: ri, eventIndex: i, kind: "kan", seat: e.seat, turn: state.turns[e.seat], callout: "Kan", tile: e.added ?? e.tiles[0], state: snap(), event: e, reveal: [] });
          break;
        case "kita":
          push({ id, roundIndex: ri, eventIndex: i, kind: "kita", seat: e.seat, turn: state.turns[e.seat], callout: isFlower(e.tile) ? "Flower" : "Kita", tile: e.tile, state: snap(), event: e, reveal: [] });
          break;
        case "agari": {
          const callout = e.from === e.seat ? "Tsumo" : "Ron";
          const s = snap();
          push({ id: id + "a", roundIndex: ri, eventIndex: i, kind: "win", seat: e.seat, callout, tile: e.winTile, state: s, event: e, reveal: [e.seat] });
          push({ id: id + "b", roundIndex: ri, eventIndex: i, kind: "result", seat: e.seat, tile: e.winTile, state: s, event: e, reveal: [e.seat] });
          break;
        }
        case "ryuukyoku": {
          const tenpai = (e.tenpai ?? (state.wallLeft === 0 ? tenpaiSeats(state) : [])).filter((x) => !state.dead[x]);
          push({ id, roundIndex: ri, eventIndex: i, kind: "ryuukyoku", callout: "Draw", state: snap(), event: e, reveal: tenpai });
          break;
        }
        case "show":
        case "deadHand":
          push({ id, roundIndex: ri, eventIndex: i, kind: e.type, seat: e.seat, state: snap(), event: e, reveal: [] });
          break;
        case "penalty":
          push({ id, roundIndex: ri, eventIndex: i, kind: "penalty", seat: e.seat, state: snap(), event: e, reveal: [] });
          break;
      }
    }
    // A partial log may stop before the round's result: say so at its last step.
    const ended = events.some((e) => e.type === "agari" || e.type === "ryuukyoku" || (e.type === "penalty" && e.ends));
    if (!ended) push({ id: `${base}.end`, roundIndex: ri, eventIndex: events.length, kind: "end", state: structuredClone(state), reveal: [] });
  });
  return steps;
}

/** The step a log asks to open on (kai-log `start`): the first step at or after that event; -1 when none is set. */
export function startStep(steps: Step[], log: GameLog): number {
  const st = log.start;
  if (!st) return -1;
  return steps.findIndex((s) => s.roundIndex === st.round && s.eventIndex >= st.event);
}

/** Index of the step with this id, or -1. */
export function findStep(steps: Step[], id: string): number {
  return steps.findIndex((s) => s.id === id);
}

/** True for steps where `seat` takes its turn: a draw, a call, or a riichi callout. */
export function isTurnOf(step: Step, seat: number): boolean {
  return step.seat === seat && (step.kind === "draw" || step.kind === "call");
}

/** True for steps that are `seat`'s own moves (draws, discards, riichi, calls, kans, kita, its win): what a review of
 * that player can annotate. */
export function isMoveOf(step: Step, seat: number): boolean {
  return step.seat === seat && !["start", "ryuukyoku", "show", "deadHand", "penalty", "end"].includes(step.kind);
}

/** What `seat` could have done with another player's discard. Ron means the shape completes; yaku and furiten
 * aren't checked. */
export interface CallChance {
  chi: boolean;
  pon: boolean;
  kan: boolean;
  ron: boolean;
}

/** `seat`'s options on another player's discard at this step, or undefined when it had none. */
export function callChance(step: Step, seat: number): CallChance | undefined {
  if (step.kind !== "discard" || step.seat === seat || step.seat === undefined || step.tile === undefined || isFlower(step.tile)) return undefined;
  const s = step.state;
  // A hand with unknown tiles, the wrong count, or ruled dead has no chances Kai can name.
  if (!handReadable(s, seat)) return undefined;
  const hand = s.hands[seat]!;
  const k = kind(step.tile);
  const counts = toCounts(hand);
  const melds = s.melds[seat]!.filter((m) => m.kind !== "kita").length;
  counts[k]!++;
  const ron = shanten(counts, melds).shanten === -1;
  counts[k]!--;
  // In riichi, or on the last discard, only a ron is possible.
  const callsOk = !s.riichi[seat] && s.wallLeft > 0;
  const pon = callsOk && counts[k]! >= 2;
  const kan = callsOk && counts[k]! >= 3;
  let chi = false;
  if (callsOk && s.players === 4 && (step.seat + 1) % 4 === seat && k < 27) {
    const n = k % 9;
    const has = (d: number) => n + d >= 0 && n + d <= 8 && counts[k + d]! > 0;
    chi = (has(-2) && has(-1)) || (has(-1) && has(1)) || (has(1) && has(2));
  }
  return chi || pon || kan || ron ? { chi, pon, kan, ron } : undefined;
}

/**
 * True for the steps where `seat` made a choice, the places a review of that player annotates: its discards (a
 * riichi on its discard), calls, kans, kita and wins, and other players' discards it could have called or ronned.
 * Draws aren't choices.
 */
export function isDecisionOf(step: Step, seat: number): boolean {
  if (step.seat === seat) return ["discard", "call", "kan", "kita", "win"].includes(step.kind);
  return callChance(step, seat) !== undefined;
}

/** The position the choice at step `index` was made from: for a discard, the table just before it. */
export function decisionState(steps: Step[], index: number): TableState {
  const st = steps[index]!;
  return st.kind === "discard" && index > 0 ? steps[index - 1]!.state : st.state;
}

/** One part of an action: "draw 4p", "riichi", "discard 9m", "pon E", "kan 5s", "kita", "flower", "tsumo 3m", "ron 7p",
 * or "pass" on another player's discard it could have called (`options`). */
export interface ActionPart {
  verb: "draw" | "discard" | "riichi" | "chi" | "pon" | "kan" | "kita" | "flower" | "tsumo" | "ron" | "pass";
  tile?: Tile;
  options?: ("chi" | "pon" | "kan" | "ron")[];
}

/**
 * A player's action within a round: a turn from its draw or call to its discard (with any kans, kita and riichi in
 * between), a tsumo, or a ron.
 */
export interface PlayerAction {
  /** Indexes of the steps in this action; the first is where the turn starts (draw, call, or the ron). */
  steps: number[];
  /** The step where the choice was made (the discard, call, kan, win, or the passed discard): where notes go. */
  decision: number;
  /** The player's own turn number in the round (draws and calls count); for a ron, the turn it came after. */
  turn: number;
  parts: ActionPart[];
  /** Shanten of the 13-tile hand when the turn started, and after its discard (only for turns ending in a discard). */
  shantenBefore?: number;
  shantenAfter?: number;
  /** The best shanten any discard from the same hand would have left (turns ending in a discard). */
  shantenBest?: number;
}

/** "tenpai": the turn reached tenpai; "tenpai declined": another cut would have been tenpai and this one isn't. */
export function tenpaiNote(a: PlayerAction): "tenpai" | "tenpai declined" | undefined {
  if (a.shantenAfter === undefined || a.shantenBest === undefined) return undefined;
  if (a.shantenAfter === 0 && a.shantenBefore !== 0) return "tenpai";
  if (a.shantenBest === 0 && a.shantenAfter > 0) return "tenpai declined";
  return undefined;
}

/** Lowest shanten reachable by discarding one tile from a 3n+2 hand. */
function bestDiscardShanten(hand: Tile[], melds: number): number {
  const counts = toCounts(hand);
  let best = Infinity;
  for (let k = 0; k < 34; k++) {
    if (!counts[k]) continue;
    counts[k]!--;
    best = Math.min(best, shanten(counts, melds).shanten);
    counts[k]!++;
  }
  return best;
}

const handShanten = (s: TableState, seat: number) =>
  !handReadable(s, seat) ? undefined : shanten(toCounts(s.hands[seat]!), s.melds[seat]!.filter((m) => m.kind !== "kita").length).shanten;

/** `seat`'s actions in round `roundIndex`, in order. */
export function playerActions(steps: Step[], roundIndex: number, seat: number): PlayerAction[] {
  const out: PlayerAction[] = [];
  let cur: PlayerAction | undefined;
  let lastTurn = 0;
  for (const st of steps) {
    if (st.roundIndex !== roundIndex) continue;
    if (st.seat !== seat) {
      const c = callChance(st, seat);
      if (c && !takenBy(steps, st.index, seat)) {
        const options = (["ron", "kan", "pon", "chi"] as const).filter((o) => c[o]);
        out.push({ steps: [st.index], decision: st.index, turn: lastTurn, parts: [{ verb: "pass", tile: st.tile, options }] });
      }
      continue;
    }
    const prev = steps[st.index - 1]!;
    const start = (parts: ActionPart[]) => {
      cur = { steps: [st.index], decision: -1, turn: st.turn ?? lastTurn, parts, shantenBefore: handShanten(prev.state, seat) };
      out.push(cur);
    };
    const e = st.event;
    switch (st.kind) {
      case "draw":
        // A draw while a turn is still open (after a kan or kita) is its replacement draw.
        if (cur) {
          cur.steps.push(st.index);
          cur.parts.push({ verb: "draw", tile: st.tile });
        } else start([{ verb: "draw", tile: st.tile }]);
        lastTurn = st.turn ?? lastTurn;
        break;
      case "call":
        start([{ verb: e?.type === "call" && e.kind !== "daiminkan" ? e.kind : "kan", tile: st.tile }]);
        lastTurn = st.turn ?? lastTurn;
        break;
      case "kan":
      case "kita":
      case "riichi":
        if (!cur) break;
        cur.steps.push(st.index);
        cur.parts.push(st.kind === "kita" ? { verb: isFlower(st.tile) ? "flower" : "kita" } : st.kind === "kan" ? { verb: "kan", tile: st.tile } : { verb: "riichi" });
        break;
      case "discard":
        if (!cur) break;
        cur.steps.push(st.index);
        cur.parts.push({ verb: "discard", tile: st.tile });
        cur.shantenAfter = handShanten(st.state, seat);
        cur.shantenBest = handReadable(prev.state, seat)
          ? bestDiscardShanten(prev.state.hands[seat]!, prev.state.melds[seat]!.filter((m) => m.kind !== "kita").length)
          : undefined;
        cur = undefined;
        break;
      case "win":
        if (e?.type === "agari" && e.from === seat && cur) {
          // Tsumo: the turn's draw is the winning tile.
          cur.steps.push(st.index);
          cur.parts = [...cur.parts.slice(0, -1), { verb: "tsumo", tile: st.tile }];
          cur.shantenBefore = undefined;
        } else {
          cur = { steps: [st.index], decision: st.index, turn: lastTurn, parts: [{ verb: "ron", tile: st.tile }] };
          out.push(cur);
        }
        break;
      case "result":
        if (cur) cur.steps.push(st.index);
        cur = undefined;
        break;
    }
  }
  for (const a of out) if (a.decision < 0) a.decision = a.steps.find((i) => isDecisionOf(steps[i]!, seat)) ?? a.steps.at(-1)!;
  return out;
}

/** Whether `seat` called or ronned the discard at step `i` (calls and wins come right after it). */
function takenBy(steps: Step[], i: number, seat: number): boolean {
  for (let j = i + 1; j < steps.length; j++) {
    const s = steps[j]!;
    if (s.kind !== "call" && s.kind !== "win" && s.kind !== "result") return false;
    if (s.seat === seat && s.kind !== "result") return true;
  }
  return false;
}

/** The action containing step `index`, if it is one of `seat`'s. */
export function actionAt(steps: Step[], index: number, seat: number): PlayerAction | undefined {
  const st = steps[index];
  if (!st) return undefined;
  return playerActions(steps, st.roundIndex, seat).find((a) => a.steps.includes(index));
}
