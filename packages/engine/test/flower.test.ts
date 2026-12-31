import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSteps, efficiency, exportTenhou6, handValue, isFlower, parseKaiLog, parseMpsz, parseTiles, POCCHI, playerActions, shanten, toCounts, toKaiLog, visibleCounts, winContext,
  type KaiLog,
} from "../src/index.ts";
import { readJson } from "./helpers.ts";

const file = (): KaiLog => readJson("logs/flower-sample.kai-log.json");
const events = (f: KaiLog, e: KaiLog["rounds"][0]["events"]) => ({ ...f, rounds: [{ ...f.rounds[0]!, events: e }] });

const FLOWER = parseMpsz("1f")[0]!;

describe("flowers as nukidora", () => {
  const log = parseKaiLog(file());
  const steps = buildSteps(log);
  const end = steps.find((s) => s.kind === "win")!;

  it("sets them aside, each replaced from a wall four tiles longer", () => {
    expect(steps[0]!.state.wallLeft).toBe(59);
    const first = steps.find((s) => s.kind === "kita")!;
    expect([first.callout, first.tile]).toEqual(["Flower", parseMpsz("3f")[0]]);
    expect(end.state.melds.map((ms) => ms.filter((m) => m.kind === "kita").length)).toEqual([2, 1, 0]);
    expect(steps.find((s) => s.kind === "draw" && s.eventIndex > first.eventIndex)!.state.drawn!.rinshan).toBe(true);
    expect(playerActions(steps, 0, 0)[0]!.parts.map((p) => p.verb)).toEqual(["draw", "flower", "draw", "flower", "draw", "discard"]);
  });

  it("scores one dora each, and one more per flower indicator", () => {
    const value = (indicators = end.state.doraIndicators, ura = parseTiles("2m")) =>
      handValue(winContext({ ...end.state, doraIndicators: indicators }, 0, parseTiles("6s")[0]!, true, ura))!;
    const han = (v: ReturnType<typeof value>) => Object.fromEntries(v.yaku.map((y) => [y.id, y.han]));
    expect(han(value())).toEqual({ riichi: 1, ippatsu: 1, "menzen-tsumo": 1, pinfu: 1, dora: 1, flower: 2 });
    expect(value().points).toBe(12000);
    expect(han(value([...end.state.doraIndicators, FLOWER])).dora).toBe(3);
    expect(han(value(undefined, [FLOWER])).ura).toBe(2);
    // West points to North, which is no nukidora here.
    expect(han(value([43])).dora).toBeUndefined();
  });

  it("never help the hand that holds them", () => {
    const hand = [...parseTiles("234567p34599s78s"), FLOWER];
    expect(toCounts(hand)).toHaveLength(34);
    const [best, ...rest] = efficiency(hand);
    expect(isFlower(best!.discard)).toBe(true);
    expect([best!.discard, best!.shanten]).toEqual([FLOWER, 0]);
    expect(rest.every((o) => o.acceptance.count < best!.acceptance.count || o.shanten > 0)).toBe(true);
    expect(shanten(toCounts(hand)).shanten).toBe(0);
    expect(visibleCounts(end.state, 0).every(Number.isFinite)).toBe(true);
  });

  it("round-trips, and can't be a tenhou.net/6 log", () => {
    const back = toKaiLog(log);
    expect(back.rules!.nukidora).toBe("flower");
    expect(back.rounds[0]!.events).toContain("0f");
    expect(parseKaiLog(JSON.parse(JSON.stringify(back)))).toEqual(log);
    expect(exportTenhou6(log).blocks!.map((b) => b.why)).toEqual(["flower", "pocchi"]);
  });

  it("refuses flowers without the rule, a North set aside with it, and a fifth flower", () => {
    const { nukidora: _, ...rules } = file().rules!;
    expect(() => parseKaiLog({ ...file(), rules })).toThrow(/need rules\.nukidora/);
    expect(() => parseKaiLog(events(file(), ["0+4z", { t: "kita", seat: 0, tile: "4z" }]))).toThrow(/only a flower/);
    expect(() => parseKaiLog(events(file(), ["0+1f", "0f", "0+2f", "0f", "0+3f", "0f", "0+4f"]))).toThrow(/more than 4 flowers/);
    expect(() => parseKaiLog({ ...file(), rules: { nukidora: "plum" as "north" } })).toThrow(/north.*flower/);
  });

  it("matches the schema", () => {
    const schema = JSON.parse(readFileSync(new URL("../../../docs/schema/kai-log.schema.json", import.meta.url), "utf8"));
    const token = new RegExp(schema.$defs.token.pattern);
    for (const e of file().rounds.flatMap((r) => r.events)) if (typeof e === "string") expect(e).toMatch(token);
    for (const h of file().rounds[0]!.haipai) expect(h).toMatch(new RegExp(schema.$defs.mpsz.pattern));
    expect("0+5f").not.toMatch(token);
  });
});

describe("the shiro pocchi", () => {
  const log = parseKaiLog(file());
  const end = buildSteps(log).filter((s) => s.kind === "win")[1]!;
  const ctx = winContext(end.state, 0, POCCHI, true);
  const [six, nine, white] = parseTiles("69s5z") as [number, number, number];

  it("is the best winning tile when drawn in riichi", () => {
    // Waits 6s and 9s; 9s is dora here.
    const as = (t: number) => handValue({ ...ctx, winTile: t, concealed: [...ctx.concealed.filter((x) => x !== POCCHI), t] })!;
    expect(as(nine).han).toBe(as(six).han + 1);
    expect(handValue(ctx)).toEqual(as(nine));
    expect(handValue(ctx)!.points).toBe(12000);
  });

  it("is a White otherwise", () => {
    expect(handValue({ ...ctx, riichi: false })).toBeNull();
    expect(handValue({ ...ctx, tsumo: false })).toBeNull();
    const pon = { ...ctx, riichi: false, winTile: white, concealed: [...parseTiles("234567p345s99s5z5z").slice(0, 11), white, white, POCCHI] };
    expect(handValue(pon)!.yaku.map((y) => y.id)).toContain("haku");
  });

  it("is written 0z, once at most", () => {
    expect(parseMpsz("05z")).toEqual([POCCHI, white]);
    expect(() => parseKaiLog(events(file(), ["0+0z", "0-1z", "1+0z"]))).toThrow();
    expect(() => parseKaiLog({ ...file(), rounds: [{ ...file().rounds[1]!, events: ["0+0z", "0-1z", "1+0z"] }] })).toThrow(/more than one shiro pocchi/);
  });

  it("copies as a White, unless it won as a wild card", () => {
    const f = file();
    const { nukidora: _, ...rules } = f.rules!;
    const round = f.rounds[1]!;
    const json = exportTenhou6(parseKaiLog({ ...f, rules, rounds: [{ ...round, events: [...round.events.slice(0, -1), "0-0z*", { t: "ryuukyoku", deltas: [0, 0, 0] }] }] })).json!;
    expect((json.log[0]![5] as unknown[]).at(-1)).toBe(45);
    expect(exportTenhou6(parseKaiLog({ ...f, rules, rounds: [round] })).blocks).toEqual([{ why: "pocchi", round: 0, seat: 0 }]);
  });
});
