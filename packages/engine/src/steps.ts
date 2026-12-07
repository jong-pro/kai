/**
 * The viewer's stopping points (reviewer.md, "Stepping"). Each step is a table state that can be shown, linked to and
 * annotated. Order follows Tenhou's viewer: a riichi shows the callout with the tile still in hand, then the tile
 * goes in; the riichi stick appears with the next step; a win shows the callout and the opened hand, then the result.
 *
 * Step ids are stable and readable: "E2-0" is the round start, "E2-0.37" the step for event 37 of that round,
 * "E2-0.37a"/"E2-0.37b" the two halves of a riichi or a win.
 */
import type { Event, GameLog } from "./log.ts";
import { apply, initialState, roundName, type TableState } from "./replay.ts";
import { shanten } from "./shanten.ts";
import { toCounts, type Tile } from "./tiles.ts";

/** Seats whose closed hand is one tile from complete (tenhou.net/6 logs don't list them). */
function tenpaiSeats(s: TableState): number[] {
  return s.hands.flatMap((h, seat) => {
    const melds = s.melds[seat]!.filter((m) => m.kind !== "kita").length;
    return shanten(toCounts(h), melds).shanten === 0 ? [seat] : [];
  });
}

export type StepKind = "start" | "draw" | "discard" | "riichi" | "call" | "kan" | "kita" | "win" | "result" | "ryuukyoku";

export type Callout = "Riichi" | "Chi" | "Pon" | "Kan" | "Kita" | "Ron" | "Tsumo" | "Draw";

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
  log.rounds.forEach((round, ri) => {
    const base = label(log, ri);
    const state = initialState(log, ri);
    push({ id: base, roundIndex: ri, eventIndex: -1, kind: "start", state: structuredClone(state), reveal: [] });
    const events = round.events;
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      const id = `${base}.${i}`;
      // Shown with a neighbouring step: a dora flip with the kan or discard before it, the riichi stick with the
      // step after the declaration.
      if (e.type === "dora" || e.type === "riichiAccepted") {
        apply(state, e);
        continue;
      }
      if (e.type === "discard" && e.riichi) {
        push({ id: id + "a", roundIndex: ri, eventIndex: i, kind: "riichi", seat: e.seat, turn: state.turns[e.seat], callout: "Riichi", tile: e.tile, state: structuredClone(state), event: e, reveal: [] });
      }
      apply(state, e);
      // Dora flips that follow at once belong to this step.
      while (events[i + 1]?.type === "dora") apply(state, events[++i]!);
      const snap = () => structuredClone(state);
      switch (e.type) {
        case "draw":
          push({ id, roundIndex: ri, eventIndex: i, kind: "draw", seat: e.seat, turn: state.turns[e.seat], tile: e.tile, state: snap(), event: e, reveal: [] });
          break;
        case "discard":
          push({ id: e.riichi ? id + "b" : id, roundIndex: ri, eventIndex: i, kind: "discard", seat: e.seat, turn: state.turns[e.seat], tile: e.tile, state: snap(), event: e, reveal: [] });
          break;
        case "call":
          push({ id, roundIndex: ri, eventIndex: i, kind: "call", seat: e.seat, turn: state.turns[e.seat], callout: e.kind === "chi" ? "Chi" : e.kind === "pon" ? "Pon" : "Kan", tile: e.called, state: snap(), event: e, reveal: [] });
          break;
        case "kan":
          push({ id, roundIndex: ri, eventIndex: i, kind: "kan", seat: e.seat, turn: state.turns[e.seat], callout: "Kan", tile: e.added ?? e.tiles[0], state: snap(), event: e, reveal: [] });
          break;
        case "kita":
          push({ id, roundIndex: ri, eventIndex: i, kind: "kita", seat: e.seat, turn: state.turns[e.seat], callout: "Kita", tile: e.tile, state: snap(), event: e, reveal: [] });
          break;
        case "agari": {
          const callout = e.from === e.seat ? "Tsumo" : "Ron";
          const s = snap();
          push({ id: id + "a", roundIndex: ri, eventIndex: i, kind: "win", seat: e.seat, callout, tile: e.winTile, state: s, event: e, reveal: [e.seat] });
          push({ id: id + "b", roundIndex: ri, eventIndex: i, kind: "result", seat: e.seat, tile: e.winTile, state: s, event: e, reveal: [e.seat] });
          break;
        }
        case "ryuukyoku": {
          const tenpai = e.tenpai ?? (state.wallLeft === 0 ? tenpaiSeats(state) : []);
          push({ id, roundIndex: ri, eventIndex: i, kind: "ryuukyoku", callout: "Draw", state: snap(), event: e, reveal: tenpai });
          break;
        }
      }
    }
  });
  return steps;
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
  return step.seat === seat && step.kind !== "start" && step.kind !== "ryuukyoku";
}

/** One part of an action: "draw 4p", "riichi", "discard 9m", "pon E", "kan 5s", "kita", "tsumo 3m", "ron 7p". */
export interface ActionPart {
  verb: "draw" | "discard" | "riichi" | "chi" | "pon" | "kan" | "kita" | "tsumo" | "ron";
  tile?: Tile;
}

/**
 * A player's action within a round: a turn from its draw or call to its discard (with any kans, kita and riichi in
 * between), a tsumo, or a ron.
 */
export interface PlayerAction {
  /** Indexes of the steps in this action; the first is where the turn starts (draw, call, or the ron). */
  steps: number[];
  /** The player's own turn number in the round (draws and calls count); for a ron, the turn it came after. */
  turn: number;
  parts: ActionPart[];
  /** Shanten of the 13-tile hand when the turn started, and after its discard (only for turns ending in a discard). */
  shantenBefore?: number;
  shantenAfter?: number;
}

const handShanten = (s: TableState, seat: number) =>
  shanten(toCounts(s.hands[seat]!), s.melds[seat]!.filter((m) => m.kind !== "kita").length).shanten;

/** `seat`'s actions in round `roundIndex`, in order. */
export function playerActions(steps: Step[], roundIndex: number, seat: number): PlayerAction[] {
  const out: PlayerAction[] = [];
  let cur: PlayerAction | undefined;
  let lastTurn = 0;
  for (const st of steps) {
    if (st.roundIndex !== roundIndex || st.seat !== seat) continue;
    const prev = steps[st.index - 1]!;
    const start = (parts: ActionPart[]) => {
      cur = { steps: [st.index], turn: st.turn ?? lastTurn, parts, shantenBefore: handShanten(prev.state, seat) };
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
        cur.parts.push(st.kind === "kita" ? { verb: "kita" } : st.kind === "kan" ? { verb: "kan", tile: st.tile } : { verb: "riichi" });
        break;
      case "discard":
        if (!cur) break;
        cur.steps.push(st.index);
        cur.parts.push({ verb: "discard", tile: st.tile });
        cur.shantenAfter = handShanten(st.state, seat);
        cur = undefined;
        break;
      case "win":
        if (e?.type === "agari" && e.from === seat && cur) {
          // Tsumo: the turn's draw is the winning tile.
          cur.steps.push(st.index);
          cur.parts = [...cur.parts.slice(0, -1), { verb: "tsumo", tile: st.tile }];
          cur.shantenBefore = undefined;
        } else {
          cur = { steps: [st.index], turn: lastTurn, parts: [{ verb: "ron", tile: st.tile }] };
          out.push(cur);
        }
        break;
      case "result":
        if (cur) cur.steps.push(st.index);
        cur = undefined;
        break;
    }
  }
  return out;
}

/** The action containing step `index`, if it is one of `seat`'s. */
export function actionAt(steps: Step[], index: number, seat: number): PlayerAction | undefined {
  const st = steps[index];
  if (!st) return undefined;
  return playerActions(steps, st.roundIndex, seat).find((a) => a.steps.includes(index));
}
