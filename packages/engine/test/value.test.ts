import { describe, expect, it } from "vitest";
import { handValue, parseTiles, roundName, scorePoints, walk, winContext, type GameLog } from "../src/index.ts";
import { reviewedGames, tenhouFixtures } from "./helpers.ts";

const all: [string, GameLog][] = [
  ...tenhouFixtures(),
  ...Object.entries(reviewedGames()).map(([n, g]) => [`review ${n}`, g.log] as [string, GameLog]),
];

/** Tenhou sanma reports kita inside its dora count; Kai lists it separately. */
const fold = (ys: { id: string; han: number }[]) => {
  const o: Record<string, number> = {};
  for (const y of ys) {
    const id = y.id === "kita" ? "dora" : y.id;
    o[id] = (o[id] ?? 0) + y.han;
  }
  return o;
};

describe.each(all)("%s", (_n, log) => {
  it("scores every win exactly as the platform did (yaku, fu, points)", () => {
    for (let ri = 0; ri < log.rounds.length; ri++) {
      for (const { state, event: e } of walk(log, ri)) {
        if (e.type !== "agari") continue;
        const v = handValue(winContext(state, e.seat, e.winTile!, e.seat === e.from, e.uraIndicators));
        const where = `${roundName(log.rounds[ri]!.round)} seat ${e.seat}`;
        expect(fold(v!.yaku), where).toEqual(fold(e.yaku!));
        if (e.fu !== undefined) expect(v!.fu, where).toBe(e.fu);
        if (!v!.yakuman) expect(v!.fuParts!.reduce((n, p) => n + p.fu, 0), where).toBe(v!.fu);
        if (e.points !== undefined) expect(v!.points, where).toBe(e.points);
      }
    }
  });
});

describe("handValue", () => {
  const base = { melds: [], seatWind: 1, roundWind: 0, dealer: false, doraIndicators: [41] };
  it("pinfu tsumo is 20 fu; the same hand by ron is 30", () => {
    const concealed = parseTiles("234m 456p 678s 23455s");
    const tsumo = handValue({ ...base, concealed, winTile: 32, tsumo: true, riichi: true })!;
    expect([tsumo.fu, tsumo.han]).toEqual([20, 4]); // riichi tsumo pinfu tanyao
    const ron = handValue({ ...base, concealed, winTile: 32, tsumo: false, riichi: true })!;
    expect([ron.fu, ron.han, ron.points]).toEqual([30, 3, 3900]);
  });
  it("prefers the higher-scoring reading (sanankou over iipeikou on 111222333)", () => {
    const v = handValue({ ...base, concealed: parseTiles("111222333m 789p 55s"), winTile: 35, tsumo: true })!;
    expect(v.yaku.map((y) => y.id)).toContain("sanankou");
  });
  it("lists how the fu was counted", () => {
    const v = handValue({ ...base, concealed: parseTiles("999m 123p 456s 789s 55z"), winTile: 22, tsumo: false, riichi: true })!;
    expect(v.fuParts).toEqual([
      { id: "base", fu: 20 },
      { id: "closed-ron", fu: 10 },
      { id: "set", fu: 8, k: 8, open: false, kan: false },
      { id: "pair", fu: 2, k: 31, why: "dragon" },
      { id: "wait", fu: 2, wait: "kanchan" },
      { id: "round-up", fu: 8 },
    ]);
    expect(v.fu).toBe(50);
  });
  it("returns null without a yaku", () => {
    expect(handValue({ ...base, concealed: parseTiles("123m 456p 789s 11z"), winTile: 13, tsumo: false, melds: [{ kind: "chi", tiles: parseTiles("789m") }] })).toBeNull();
  });
  it("scores limits", () => {
    expect(scorePoints(5, 30, false, false).points).toBe(8000);
    expect(scorePoints(4, 40, true, false).points).toBe(12000);
    expect(scorePoints(3, 30, false, true).tsumoPayments).toEqual([2000, 1000]);
  });
});
