import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSteps, dangerFact, exportTenhou6, handValue, initialState, parseKaiLog, parseTiles, toKaiLog, winContext,
  type HandValue, type KaiLog,
} from "../src/index.ts";

type Yakuhai = NonNullable<NonNullable<KaiLog["rules"]>["yakuhai"]>;

/** Seat 1 (South in E1) rons 7p from seat 0 with a pon of `trip`, on 234m 567p 88s, no other yaku. */
const file = (yakuhai: Yakuhai | undefined, trip = "3z", round = "E1"): KaiLog => ({
  format: "kai-log", version: 1, players: 4, rules: { yakuhai },
  rounds: [{
    round, scores: [25000, 25000, 25000, 25000], dora: "1s",
    haipai: ["?????????????", `234m56p88s99s${trip[0]!.repeat(2)}${trip[1]}67z`, "?????????????", "?????????????"],
    events: [
      `0+${trip}`, `0-${trip}`, `1p${trip[0]!.repeat(2)}${trip[1]}`, "1-6z", "2+5z", "2-5z", "3+5z", "3-5z", "0+9s", "0-9s", "1p99s", "1-7z",
      "2+6z", "2-6z", "3+6z", "3-6z", "0+7p", "0-7p",
      { t: "agari", seat: 1, from: 0, tile: "7p", deltas: [-1000, 1000, 0, 0] },
    ],
  }],
});
const win = (f: KaiLog): HandValue | null => {
  const s = buildSteps(parseKaiLog(f)).find((x) => x.kind === "win")!.state;
  return handValue(winContext(s, 1, parseTiles("7p")[0]!, false));
};
const ids = (v: HandValue | null) => v?.yaku.map((y) => [y.id, y.han]);
const TONSHABA: Yakuhai = { E: ["1z", "3z"], S: ["2z", "4z"] };

describe("yakuhai for everyone (rules.yakuhai)", () => {
  it("gives every player the listed tiles, only in their round", () => {
    expect(win(file(undefined))).toBeNull();
    expect(ids(win(file(TONSHABA)))).toEqual([["yakuhai:3z", 1]]);
    expect(win(file(TONSHABA, "4z"))).toBeNull();
    expect(ids(win(file(TONSHABA, "1z")))).toEqual([["round-wind", 1]]);
    expect(ids(win(file({ E: ["1z", "4z"], S: ["2z", "4z"] }, "4z")))).toEqual([["yakuhai:4z", 1]]);
  });

  it("adds to the seat wind, and leaves unlisted rounds alone", () => {
    expect(ids(win(file({ E: ["1z", "2z"] }, "2z")))).toEqual([["seat-wind", 1], ["yakuhai:2z", 1]]);
    expect(ids(win(file({ S: ["2z", "4z"] }, "1z")))).toEqual([["round-wind", 1]]);
  });

  it("replaces the round's own wind", () => {
    expect(win(file({ E: ["3z"] }, "1z"))).toBeNull();
    expect(win(file({ E: [] }, "1z"))).toBeNull();
  });

  it("takes a number tile", () => {
    expect(ids(win(file({ E: ["1z", "2p"] }, "2p")))).toEqual([["yakuhai:2p", 1]]);
  });

  it("counts 2 fu for a pair, which rules out pinfu", () => {
    const hand = (pair: string, yakuhai?: number[]) =>
      handValue({
        concealed: parseTiles("234m567p345678s" + pair), winTile: parseTiles("7p")[0]!, tsumo: false, melds: [],
        seatWind: 1, roundWind: 0, dealer: false, riichi: true, doraIndicators: [], yakuhai,
      })!;
    expect(ids(hand("44z"))).toEqual([["riichi", 1], ["pinfu", 1]]);
    const v = hand("44z", [27, 30]);
    expect(ids(v)).toEqual([["riichi", 1]]);
    expect(v.fuParts).toContainEqual({ id: "pair", fu: 2, k: 30, why: "yakuhai" });
    expect(hand("44z", [27]).fuParts).toEqual(hand("44z").fuParts);
  });

  it("reaches the danger facts", () => {
    const west = parseTiles("3z")[0]!;
    const fact = (y?: Yakuhai) => dangerFact(initialState(parseKaiLog(file(y)), 0), 1, 0, west).yakuhaiForOpponent;
    expect([fact(), fact(TONSHABA)]).toEqual([false, true]);
  });

  it("round-trips, matches the schema's tile pattern, and refuses what can't be one", () => {
    const f = file({ E: ["1z", "5p"], S: [] });
    expect(toKaiLog(parseKaiLog(f)).rules!.yakuhai).toEqual({ E: ["1z", "5p"], S: [] });
    expect(parseKaiLog(JSON.parse(JSON.stringify(toKaiLog(parseKaiLog(f)))))).toEqual(parseKaiLog(f));
    const schema = JSON.parse(readFileSync(new URL("../../../docs/schema/kai-log.schema.json", import.meta.url), "utf8"));
    const tile = new RegExp(schema.$defs.yakuhai.items.pattern);
    for (const t of ["1z", "4z", "5p"]) expect(t).toMatch(tile);
    for (const t of ["5z", "0z", "0p", "1f", "?", "13z"]) {
      expect(t).not.toMatch(tile);
      expect(() => parseKaiLog(file({ E: [t] })), t).toThrow();
    }
    expect(() => parseKaiLog(file({ E: ["5z"] }))).toThrow(/dragons are always yakuhai/);
    expect(() => parseKaiLog(file({ E: ["1z", "1z"] }))).toThrow(/twice/);
    expect(() => parseKaiLog(file({ East: ["1z"] } as Yakuhai))).toThrow(/E, S, W and N/);
    expect(() => parseKaiLog(file(["1z"] as Yakuhai))).toThrow(/per round wind/);
  });

  it("is named in a tenhou.net/6 copy", () => {
    const f: KaiLog = JSON.parse(readFileSync(new URL("../../../data/logs/flower-sample.kai-log.json", import.meta.url), "utf8"));
    const round = f.rounds[1]!;
    const events = [...round.events.slice(0, -2), "0+6s", { t: "agari", seat: 0, from: 0, tile: "6s", deltas: [13200, -6100, -6100], points: 12000, yaku: [{ id: "yakuhai:3z", han: 1 }, { id: "yakuhai:5m", han: 5 }] }] as KaiLog["rounds"][0]["events"];
    const json = exportTenhou6(parseKaiLog({ ...f, rules: { yakuhai: TONSHABA }, rounds: [{ ...round, events }] })).json;
    expect(JSON.stringify(json)).toContain('"役牌 西(1飜)","役牌 5m(5飜)"');
  });
});
