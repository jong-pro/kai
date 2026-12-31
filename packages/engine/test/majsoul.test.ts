import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MajsoulSanma, parseMajsoulRecord } from "../src/index.ts";
import { DATA, readJson } from "./helpers.ts";

/** majsoul-naga's own fixture (MIT): a synthetic record and the tenhou.net/6 rounds it must give. */
const sample = new Uint8Array(Buffer.from(readFileSync(DATA + "fixtures/majsoul/sample.res.b64", "utf8"), "base64"));

// A small encoder, to write records of our own.
const vint = (n: number): number[] => (n < 128 ? [n] : [(n % 128) | 128, ...vint(Math.floor(n / 128))]);
const field = (f: number, v: number | string | Uint8Array): number[] => {
  if (typeof v === "number") return [...vint(f * 8), ...vint(v)];
  const b = typeof v === "string" ? new TextEncoder().encode(v) : v;
  return [...vint(f * 8 + 2), ...vint(b.length), ...b];
};
const msg = (...fs: [number, number | string | Uint8Array][]) => Uint8Array.from(fs.flatMap(([f, v]) => field(f, v)));
const event = (name: string, body: Uint8Array): [number, Uint8Array] => [3, msg([3, msg([1, `.lq.${name}`], [2, body])])];
const record = (mode: number, ...events: [number, Uint8Array][]) =>
  msg([3, msg([5, msg([2, msg([1, mode])])])], [4, msg([1, ".lq.GameDetailRecords"], [2, msg([2, 210715], ...events)])]);
const tiles = (f: number, list: string[]) => list.map((t) => [f, t] as [number, string]);
const HAND = ["1m", "2m", "3m", "4p", "5p", "6p", "7s", "8s", "9s", "1z", "1z", "2z", "3z"];
const round = (scores: number[]) =>
  event("RecordNewRound", msg([1, 0], [2, 0], [3, 2], [4, "4m"], ...scores.map((s) => [5, s] as [number, number]), [6, 1],
    ...tiles(7, [...HAND, "5z"]), ...tiles(8, HAND), ...tiles(9, HAND), ...tiles(10, HAND)));
const four = round([25000, 25000, 25000, 24000]);

describe("Mahjong Soul records", () => {
  it("converts majsoul-naga's fixture exactly as it does", () => {
    const { log } = parseMajsoulRecord(sample);
    expect(log.log).toEqual(readJson("fixtures/majsoul/sample.expected.json"));
  });

  it("gives the honba and sticks to the first of two rons only", () => {
    const hule = (seat: number) => msg([4, seat], [11, 1], [13, 30], [15, 1000], [12, msg([2, 1], [3, 12])]);
    const { log } = parseMajsoulRecord(
      record(2, four, event("RecordDiscardTile", msg([1, 0], [2, "5z"])), event("RecordHule", msg([1, hule(1)], [1, hule(2)]))),
    );
    expect(log.log[0]!.at(-1)).toEqual([
      "和了", [-1600, 2600, 0, 0], [1, 0, 1, "30符1飜1000点", "断幺九(1飜)"], [-1000, 0, 1000, 0], [2, 0, 2, "30符1飜1000点", "断幺九(1飜)"],
    ]);
    expect(log.log[0]![6]).toEqual([60]); // the dealer's 14th tile, discarded at once
  });

  it("refuses 3-player records, by their mode or their scores", () => {
    expect(() => parseMajsoulRecord(record(12, four))).toThrow(MajsoulSanma);
    expect(() => parseMajsoulRecord(record(2, round([35000, 35000, 35000])))).toThrow(MajsoulSanma);
  });

  it("refuses bytes that aren't a record", () => {
    expect(() => parseMajsoulRecord(new Uint8Array())).toThrow(/no log/);
    expect(() => parseMajsoulRecord(sample.slice(0, 900))).toThrow();
    expect(() => parseMajsoulRecord(record(2, four))).toThrow(/no finished hands/);
  });
});
