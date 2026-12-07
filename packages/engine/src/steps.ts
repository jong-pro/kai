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
