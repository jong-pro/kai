import { describe, expect, it } from "vitest";
import { exportTenhou6, parseKaiLog, parseTenhou6, type GameLog, type KaiEvent, type KaiLog } from "../src/index.ts";
import { readJson, tenhouFixtures } from "./helpers.ts";

const whys = (log: GameLog) => exportTenhou6(log).blocks?.map((b) => b.why);
const win = (o: object): KaiEvent => ({ t: "agari", seat: 0, from: 0, deltas: [12000, -4000, -4000, -4000], ...o }) as KaiEvent;

/** One East 1 hand, seat 0's deal given; the others hold ordinary tiles. */
function hand(east: string, events: KaiEvent[], extra: Partial<KaiLog["rounds"][0]> = {}): GameLog {
  return parseKaiLog({
    format: "kai-log", version: 1, players: 4, names: ["A", "B", "C", "D"],
    rounds: [{ round: "E1", scores: [25000, 25000, 25000, 25000], dora: "9s", haipai: [east, "234567888m1234z", "123456789p1234z", "123456s1234567z"], events, ...extra }],
  });
}

describe("copying as tenhou.net/6", () => {
  it.each(tenhouFixtures())("%s reads back the same", (_, log) => {
    const { json, blocks } = exportTenhou6(log, undefined, "T");
    expect(blocks).toBeUndefined();
    const back = parseTenhou6(JSON.parse(JSON.stringify(json)));
    expect(back.players).toBe(log.players);
    expect(back.names.slice(0, log.players)).toEqual(log.names);
    log.rounds.forEach((r, i) => {
      const b = back.rounds[i]!;
      expect([b.round, b.honba, b.sticks, b.dealer, b.scores]).toEqual([r.round, r.honba, r.sticks, r.dealer, r.scores]);
      const wins = (x: typeof r) => x.events.flatMap((e) => (e.type === "agari" ? [{ seat: e.seat, from: e.from, deltas: e.deltas, han: e.han, points: e.points, yaku: e.yaku }] : []));
      expect(wins(b)).toEqual(wins(r));
      const plays = (x: typeof r) => x.events.filter((e) => ["draw", "discard", "call", "kita"].includes(e.type)).length;
      expect(plays(b)).toBe(plays(r));
    });
    for (const k of json!.log) expect(k).toHaveLength(17);
  });

  it("keeps a tenhou.net/6 log as it is, apart from names", () => {
    const raw = readJson("logs/majsoul-261127-55d3162f-f9ec-4b06-8e14-0cb4e02ee5e3.tenhou6.json");
    const log = { ...parseTenhou6(raw), names: ["P", "Q", "R", "S"] };
    expect(exportTenhou6(log, raw).json).toEqual({ ...raw, name: ["P", "Q", "R", "S"] });
    // Written afresh, the scores come out in the same words.
    const fresh = exportTenhou6(log).json!;
    const scores = (l: unknown[][]) => l.map((k) => k.at(-1) as unknown[]).map((r) => [r[0], r[1], (r[2] as unknown[])?.slice(0, 4)]);
    expect(scores(fresh.log)).toEqual(scores(raw.log));
  });

  it("flattens open riichi to riichi", () => {
    const raw = readJson("logs/open-riichi-sample.tenhou6.json");
    const log = parseTenhou6(raw);
    for (const json of [exportTenhou6(log, raw).json!, exportTenhou6(log).json!]) {
      expect(json.kai).toBeUndefined();
      expect(JSON.stringify(json)).toContain('"立直(2飜)"');
      expect(JSON.stringify(json)).not.toContain("オープン");
      expect(parseTenhou6(json).rounds[0]!.events.some((e) => e.type === "discard" && e.open)).toBe(false);
    }
  });

  it("refuses unseen tiles, wrong hand sizes and rulings, saying where", () => {
    const shouhai = exportTenhou6(parseKaiLog(readJson("logs/shouhai-sample.kai-log.json"))).blocks!;
    expect(shouhai.find((b) => b.why === "shouhai")).toEqual({ why: "shouhai", round: 0, seat: 1 });
    expect(shouhai.map((b) => b.why)).toContain("ruling");
    expect(whys(parseKaiLog(readJson("logs/camera-sample.kai-log.json")))).toEqual(expect.arrayContaining(["unknown", "scores", "unfinished"]));
    expect(whys(hand("1112345678999m1p", [{ t: "ryuukyoku", deltas: [0, 0, 0, 0] }]))).toEqual(["taahai"]);
  });

  it("writes a chombo that ends the hand as its result", () => {
    const { json } = exportTenhou6(parseKaiLog(readJson("logs/chombo-sample.kai-log.json")));
    expect(json!.log[0]!.at(-1)).toEqual(["West calls a false ron on East's riichi tile", [5000, 2000, -8000, 2000]]);
    expect(json!.log[1]!.at(-1)).toEqual(["九種九牌"]);
  });

  it("refuses riichi or a win on four of a kind as two pairs", () => {
    const draw = { t: "ryuukyoku", deltas: [0, 0, 0, 0] } as KaiEvent;
    expect(whys(hand("1111m3355p7799s6z", ["0+7z", "0-7z*R", draw]))).toEqual(["chiitoi-riichi"]);
    expect(whys(hand("1111m3355p7799s6z", ["0+7z", "0-7z*", draw]))).toBeUndefined();
    expect(whys(hand("1111m3355p7799s6z", ["0+6z", win({})]))).toEqual(["chiitoi-win"]);
    // Seven different pairs, and four copies in a hand that also reads as sets, are fine.
    expect(whys(hand("1199m3355p7799s6z", ["0+7z", "0-7z*R", draw]))).toBeUndefined();
    expect(whys(hand("1111222233344p", ["0+3p", win({})], { haipai: ["1111222233344p", "123456789m1234z", "123456789s1234z", "123456s1234567z"] }))).toBeUndefined();
  });

  it("refuses play out of turn", () => {
    expect(whys(hand("1199m3355p7799s6z", ["0+7z", "0-7z*", "2+5p", "2-5p*", { t: "ryuukyoku", deltas: [0, 0, 0, 0] }]))).toEqual(["order"]);
  });
});
