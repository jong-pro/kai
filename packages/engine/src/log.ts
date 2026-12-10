import type { Tile } from "./tiles.ts";

/**
 * Kai's canonical game record: one event stream per round. Ingest adapters (Tenhou mjlog XML, tenhou.net/6 JSON)
 * produce this; everything downstream (replay, analyzer, report) reads only this.
 */
export interface GameLog {
  source: { platform: "tenhou" | "majsoul" | "other"; id: string };
  players: 3 | 4;
  names: string[];
  /** Red fives in play. */
  aka: boolean;
  /** "east" (tonpuu) or "south" (hanchan), when known. */
  length?: "east" | "south";
  rounds: Round[];
  /** Final scores (points) by seat, when known. */
  finalScores?: number[];
}

export interface Round {
  /** 0 = East 1, 4 = South 1, 8 = West 1 … */
  round: number;
  honba: number;
  /** Riichi sticks on the table at the start. */
  sticks: number;
  dealer: number;
  /** Points by seat at the start. */
  scores: number[];
  doraIndicators: Tile[];
  /** 13 tiles per seat. */
  haipai: Tile[][];
  events: Event[];
}

export type Event =
  | { type: "draw"; seat: number; tile: Tile }
  | {
      type: "discard";
      seat: number;
      tile: Tile;
      tsumogiri: boolean;
      riichi: boolean;
      /** Open riichi (D-025): the tiles shown with the declaration, from the hand after this discard. */
      open?: Tile[];
    }
  | {
      type: "call";
      seat: number;
      kind: "chi" | "pon" | "daiminkan";
      /** The tile taken from another player's discard. */
      called: Tile;
      /** Tiles from the caller's hand. */
      own: Tile[];
      from: number;
    }
  | { type: "kan"; seat: number; kind: "ankan" | "kakan"; tiles: Tile[]; added?: Tile }
  | { type: "kita"; seat: number; tile: Tile }
  | { type: "dora"; indicator: Tile }
  | { type: "riichiAccepted"; seat: number }
  | {
      type: "agari";
      seat: number;
      /** Seat that dealt in; equals `seat` for tsumo. */
      from: number;
      winTile?: Tile;
      /** Point change by seat (including sticks/honba). */
      deltas: number[];
      han?: number;
      fu?: number;
      /** Hand value in points before honba and riichi sticks (ron: the payment; tsumo: the total paid). */
      points?: number;
      /** Yaku as awarded by the platform (Kai ids from yaku.ts), dora counts included. */
      yaku?: { id: string; han: number }[];
      uraIndicators?: Tile[];
    }
  | { type: "ryuukyoku"; reason: string; deltas: number[]; tenpai?: number[] };

export const SEAT_REL = ["self", "shimocha", "toimen", "kamicha"] as const;

/** Relative position of `other` as seen from `me` (4-player seating; in sanma toimen is absent). */
export function relative(me: number, other: number, players: 3 | 4): (typeof SEAT_REL)[number] {
  const d = (other - me + players) % players;
  if (players === 4) return SEAT_REL[d]!;
  return d === 0 ? "self" : d === 1 ? "shimocha" : "kamicha";
}
