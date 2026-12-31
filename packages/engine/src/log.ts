import type { Tile } from "./tiles.ts";

/**
 * Kai's canonical game record: one event stream per round. Ingest adapters (Tenhou mjlog XML, tenhou.net/6 JSON)
 * produce this; everything downstream (replay, analyzer, report) reads only this.
 */
export interface GameLog {
  /** `otb`: an over-the-board game (a kai-log, native-log.md). */
  source: { platform: "tenhou" | "majsoul" | "otb" | "other"; id: string; date?: string };
  /** The log's own title (kai-log `title`). */
  title?: string;
  players: 3 | 4;
  names: string[];
  /** Red fives in play. */
  aka: boolean;
  /** "east" (tonpuu) or "south" (hanchan), when known. */
  length?: "east" | "south";
  rounds: Round[];
  /** Final scores (points) by seat, when known. */
  finalScores?: number[];
  /** Red fives per suit (m, p, s), when the log says (kai-log `rules.aka`); copy checks use it. */
  akaCounts?: [number, number, number];
  /** Free text naming the rule set (kai-log `rules.name`). */
  ruleName?: string;
  /** The table sets flowers aside, not Norths (kai-log `rules.nukidora`): four more tiles in the wall. */
  nukidora?: "flower";
  /** Tiles that are yakuhai for every player, per round wind (kai-log `rules.yakuhai`, D-041). A listed round's tiles
   * replace its wind; dragons and seat winds always count. Read it through `TableState.yakuhai`. */
  yakuhai?: Partial<Record<RoundWind, Tile[]>>;
  /** Points per honba counter, when the log says (kai-log `rules.honba`): `ron` from the discarder, `tsumo` from
   * each payer. Read it through `honbaPoints`. */
  honba?: { ron: number; tsumo: number };
  /** The step a viewer opens on (kai-log `start`): round index into `rounds` and event index into its events. */
  start?: { round: number; event: number };
}

export type RoundWind = "E" | "S" | "W" | "N";

export interface Round {
  /** 0 = East 1, 4 = South 1, 8 = West 1 … */
  round: number;
  honba: number;
  /** Riichi sticks on the table at the start. */
  sticks: number;
  dealer: number;
  /** Points by seat at the start; NaN where unknown (a partial kai-log). */
  scores: number[];
  doraIndicators: Tile[];
  /** The deal per seat: 13 tiles, unless the deal itself was irregular (a kai-log). May hold UNKNOWN. */
  haipai: Tile[][];
  events: Event[];
  /**
   * kai-log only: for each event, its index in the file's `events` list. Step ids use it, so they match the file
   * (the riichi sticks Kai inserts have no place there).
   */
  fileIndex?: number[];
}

export type Event =
  | {
      type: "draw";
      seat: number;
      tile: Tile;
      /** From the dead wall. When absent, a draw right after the seat's kan or kita is the replacement draw. */
      rinshan?: boolean;
    }
  | {
      type: "discard";
      seat: number;
      tile: Tile;
      /** The tile just drawn; null when not known (a kai-log whose draw wasn't seen). */
      tsumogiri: boolean | null;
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
  /** A nukidora set aside: a North, or a flower. */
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
  | { type: "ryuukyoku"; reason: string; deltas: number[]; tenpai?: number[] }
  /** Tiles of the seat's hand made known from here on (kai-log `show`): unknown tiles become these. */
  | { type: "show"; seat: number; tiles: Tile[] }
  /** The table ruled the seat's hand dead (agari houki): it can't win and is noten at an exhaustive draw. */
  | { type: "deadHand"; seat: number; why: string }
  /** Points changed outside a win (chombo and other penalties); `ends` ends the round. `text`: the table's own words. */
  | { type: "penalty"; deltas: number[]; why: string; ends: boolean; seat?: number; text?: string };

export const SEAT_REL = ["self", "shimocha", "toimen", "kamicha"] as const;

/** Relative position of `other` as seen from `me` (4-player seating; in sanma toimen is absent). */
export function relative(me: number, other: number, players: 3 | 4): (typeof SEAT_REL)[number] {
  const d = (other - me + players) % players;
  if (players === 4) return SEAT_REL[d]!;
  return d === 0 ? "self" : d === 1 ? "shimocha" : "kamicha";
}

/** Points per honba counter: the log's own, else 100 from each payer (300 a ron in 4-player, 200 in sanma). */
export function honbaPoints(log: Pick<GameLog, "honba" | "players">): { ron: number; tsumo: number } {
  return log.honba ?? { ron: 100 * (log.players - 1), tsumo: 100 };
}
