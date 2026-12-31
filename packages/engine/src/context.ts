/** Build hand-value inputs (WinContext) from a replayed table. */
import type { TableState } from "./replay.ts";
import type { Tile } from "./tiles.ts";
import type { FixedMeld, WinContext } from "./value.ts";

export function fixedMelds(s: TableState, seat: number): FixedMeld[] {
  return s.melds[seat]!.filter((m) => m.kind !== "kita").map((m) => ({ kind: m.kind as FixedMeld["kind"], tiles: [...m.tiles] }));
}

export function seatWind(s: TableState, seat: number): number {
  return (seat - s.dealer + s.players) % s.players;
}

/** Context shared by every possible win of `seat` at this table (no concealed tiles / win tile yet). */
export function baseContext(s: TableState, seat: number): Omit<WinContext, "concealed" | "winTile" | "tsumo"> {
  const r = s.riichi[seat];
  const firstDiscardRiichi = r && s.ponds[seat]![0]?.riichi === true && s.interruptions.every((x) => x >= r.seq);
  return {
    melds: fixedMelds(s, seat),
    seatWind: seatWind(s, seat),
    roundWind: Math.floor(s.round / 4),
    dealer: seat === s.dealer,
    players: s.players,
    riichi: Boolean(r),
    doubleRiichi: Boolean(firstDiscardRiichi),
    openRiichi: Boolean(r?.open),
    ippatsu: Boolean(r?.ippatsu),
    doraIndicators: [...s.doraIndicators],
    kita: s.melds[seat]!.filter((m) => m.kind === "kita").length,
    nuki: s.nuki,
    yakuhai: s.yakuhai,
  };
}

/**
 * Context for an actual win at state `s` (state after the winning draw, or after the discard / kakan being robbed).
 */
export function winContext(s: TableState, seat: number, winTile: Tile, tsumo: boolean, ura?: Tile[]): WinContext {
  const base = baseContext(s, seat);
  const chankan = !tsumo && s.lastKakan !== undefined && s.lastKakan.seat !== seat;
  return {
    ...base,
    concealed: tsumo ? [...s.hands[seat]!] : [...s.hands[seat]!, winTile],
    winTile,
    tsumo,
    haitei: tsumo && s.wallLeft === 0,
    houtei: !tsumo && !chankan && s.wallLeft === 0,
    rinshan: tsumo && Boolean(s.drawn?.rinshan),
    chankan,
    uraIndicators: base.riichi ? ura : undefined,
  };
}
