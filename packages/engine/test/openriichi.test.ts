import { describe, expect, it } from "vitest";
import {
  buildSteps,
  dangerTable,
  handValue,
  kind,
  openRiichiWaits,
  parseTenhou6,
  parseTiles,
  walk,
  winContext,
  type Tenhou6,
} from "../src/index.ts";
import { readJson } from "./helpers.ts";

const sample = (): Tenhou6 => readJson("logs/open-riichi-sample.tenhou6.json");
const kinds = (ts: number[]) => ts.map(kind).sort((a, b) => a - b);

describe("open riichi (D-025)", () => {
  it("reads the shown tiles onto the riichi discard and the replayed riichi", () => {
    const log = parseTenhou6(sample());
    const riichi = log.rounds[0]!.events.find((e) => e.type === "discard" && e.riichi && e.seat === 1);
    expect(riichi).toMatchObject({ tile: 41, open: [33, 34, 35, 36, 37] });
    const other = log.rounds[0]!.events.find((e) => e.type === "discard" && e.riichi && e.seat === 2);
    expect(other && "open" in other).toBe(false);
    let shown: number[] | undefined;
    for (const { state, event } of walk(log, 0)) if (event.type === "riichiAccepted" && event.seat === 1) shown = state.riichi[1]?.open;
    expect(shown).toEqual([33, 34, 35, 36, 37]);
  });

  it("labels the step and scores the win with open riichi at 2 han", () => {
    const log = parseTenhou6(sample());
    const steps = buildSteps(log);
    expect(steps.filter((s) => s.kind === "riichi").map((s) => [s.seat, s.callout])).toEqual([
      [2, "Riichi"],
      [1, "OpenRiichi"],
    ]);
    for (const { state, event: e } of walk(log, 0)) {
      if (e.type !== "agari") continue;
      expect(e.yaku).toContainEqual({ id: "open-riichi", han: 2 });
      const v = handValue(winContext(state, e.seat, e.winTile!, e.seat === e.from, e.uraIndicators))!;
      expect(v.yaku).toContainEqual({ id: "open-riichi", han: 2 });
      expect(v.yaku.some((y) => y.id === "riichi")).toBe(false);
      expect(v.points).toBe(e.points);
    }
  });

  it("works out waits from a shown shape or a whole hand", () => {
    expect(kinds(openRiichiWaits(parseTiles("34567s")))).toEqual(kinds(parseTiles("258s")));
    expect(kinds(openRiichiWaits(parseTiles("6p")))).toEqual(kinds(parseTiles("6p")));
    expect(kinds(openRiichiWaits(parseTiles("55m77m")))).toEqual(kinds(parseTiles("5m7m")));
    expect(kinds(openRiichiWaits(parseTiles("234567p99p34567s")))).toEqual(kinds(parseTiles("258s")));
    expect(kinds(openRiichiWaits(parseTiles("1122m3344p5566s7z")))).toEqual(kinds(parseTiles("7z")));
  });

  it("marks danger against the open riichi as known waits", () => {
    const log = parseTenhou6(sample());
    for (const { state, event } of walk(log, 0)) {
      if (event.type !== "riichiAccepted" || event.seat !== 1) continue;
      const vs = dangerTable(state, 0, [1]).rows.map((r) => [r.name, r.facts[0]!.openRiichi]);
      expect(vs.every(([, f]) => f === "wait" || f === "not-wait")).toBe(true);
      expect(vs).toContainEqual(["8s", "wait"]);
      for (const [name, f] of vs) expect([name, f]).toEqual([name, /^[258]s$|^0s$/.test(name!) ? "wait" : "not-wait"]);
      return;
    }
    throw new Error("no open riichi found");
  });

  it("rejects entries that don't match the log", () => {
    const withEntry = (e: object) => ({ ...sample(), kai: { v: 1, openRiichi: [e] } }) as unknown as Tenhou6;
    expect(() => parseTenhou6(withEntry({ round: 0, seat: 1, tiles: [32, 33, 34] }))).toThrow(/tile 32 is not in the hand/);
    expect(() => parseTenhou6(withEntry({ round: 0, seat: 0, tiles: [11] }))).toThrow(/doesn't declare riichi/);
    expect(() => parseTenhou6(withEntry({ round: 3, seat: 1, tiles: [33] }))).toThrow(/no such round/);
    expect(() => parseTenhou6(withEntry({ round: 0, seat: 1, tiles: [99] }))).toThrow(/Tenhou tile codes/);
  });
});
