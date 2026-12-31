import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSteps,
  callChance,
  handCountIssue,
  handReadable,
  honbaPoints,
  parseKaiLog,
  parseMpsz,
  parseTenhou6,
  startStep,
  toKaiLog,
  toMpsz,
  UNKNOWN,
  type GameLog,
  type KaiLog,
} from "../src/index.ts";
import { DATA, readJson, tenhouFixtures } from "./helpers.ts";

/** The fields a kai-log adds or can't carry, dropped so logs from other formats compare equal after a round trip. */
function normal(log: GameLog) {
  const copy = JSON.parse(JSON.stringify({ ...log, akaCounts: undefined }));
  for (const r of copy.rounds) {
    delete r.fileIndex;
    for (const e of r.events) if (e.type === "kan") e.tiles.sort();
  }
  return copy;
}

const t6Samples = readdirSync(DATA + "logs")
  .filter((f) => f.endsWith(".tenhou6.json"))
  .map((f) => [f, parseTenhou6(readJson("logs/" + f), f.startsWith("majsoul") ? "majsoul" : "tenhou")] as const);

describe("round trip: GameLog → kai-log → GameLog", () => {
  for (const [name, log] of [...t6Samples, ...tenhouFixtures()]) {
    it(name, () => {
      const k = toKaiLog(log);
      // It survives JSON, as a file or a link would.
      const back = parseKaiLog(JSON.parse(JSON.stringify(k)));
      expect(normal(back)).toEqual(normal(log));
      // And the viewer's steps agree (their ids count the file's events, which leave out riichi sticks).
      expect(buildSteps(back).map((s) => s.kind)).toEqual(buildSteps(log).map((s) => s.kind));
    });
  }

  it("uses tokens for nearly everything", () => {
    const k = toKaiLog(t6Samples.find(([n]) => n.startsWith("majsoul"))![1]);
    const events = k.rounds.flatMap((r) => r.events);
    const objects = events.filter((e) => typeof e !== "string") as { t: string }[];
    expect(new Set(objects.map((o) => o.t))).toEqual(new Set(["agari", "ryuukyoku", "dora"].filter((t) => objects.some((o) => o.t === t))));
  });
});

describe("mpsz", () => {
  it("reads runs, red fives, honors and unknown tiles", () => {
    expect(parseMpsz("1129m 0p 13z??")).toEqual([11, 11, 12, 19, 52, 41, 43, UNKNOWN, UNKNOWN]);
    expect(toMpsz([11, 11, 12, 19, 52, 41, 43, UNKNOWN])).toBe("1129m0p13z?");
  });
  it("refuses what isn't mpsz", () => {
    expect(() => parseMpsz("8z")).toThrow(/1z–7z/);
    expect(() => parseMpsz("5f")).toThrow(/1f–4f/);
    expect(() => parseMpsz("12x")).toThrow(/isn't mpsz/);
    expect(() => parseMpsz("E")).toThrow(/isn't mpsz/);
  });
});

const HANDS = ["1129m345p678s133z", "2345m6789p1234s5z", "678m11p234s55z666z", "456m2468p56789s7z"];

/** The design doc's shouhai example, made complete. */
function shouhai(): KaiLog {
  return {
    format: "kai-log",
    version: 1,
    players: 4,
    names: ["East", "South", "West", "North"],
    rules: { aka: [1, 1, 1], length: "south" },
    source: { platform: "otb", date: "2026-12-14" },
    rounds: [
      {
        round: "S2",
        honba: 1,
        sticks: 0,
        scores: [31000, 22000, 25000, 22000],
        dora: "3p",
        haipai: HANDS,
        events: [
          "0+3p", "0-9m", "1-4m",
          "2+7p", "2-7p*",
          "3+4z", "3-7zR",
          "0+2s", "0-2s*",
          { t: "deadHand", seat: 1, why: "shouhai" },
          "1+5s", "1-5s*",
          "2+6p", "2-6p*",
          { t: "agari", seat: 3, from: 2, tile: "6p", deltas: [0, 0, -4200, 5200], ura: "2m" },
        ],
      },
    ],
    final: [31000, 22000, 20800, 26200],
    start: { round: 0, event: 9 },
  };
}

describe("irregular play", () => {
  it("accepts a missed draw and shows the shouhai", () => {
    const log = parseKaiLog(shouhai());
    const steps = buildSteps(log);
    const after = steps.find((s) => s.event?.type === "discard" && s.seat === 1)!;
    expect(handCountIssue(after.state, 1)).toEqual({ count: 12, expected: 13, kind: "shouhai" });
    expect(handReadable(after.state, 1)).toBe(false);
    // Nobody else is irregular.
    for (const seat of [0, 2, 3]) expect(handCountIssue(after.state, seat)).toBeUndefined();
  });

  it("records the table's ruling and stops offering that seat chances", () => {
    const log = parseKaiLog(shouhai());
    const steps = buildSteps(log);
    const dead = steps.find((s) => s.kind === "deadHand")!;
    expect(dead.seat).toBe(1);
    expect(dead.state.dead[1]).toBe(true);
    for (const s of steps.filter((x) => x.index > dead.index && x.kind === "discard")) expect(callChance(s, 1)).toBeUndefined();
  });

  it("puts the riichi stick in after the declaration, and opens on the start event", () => {
    const log = parseKaiLog(shouhai());
    const ev = log.rounds[0]!.events;
    const i = ev.findIndex((e) => e.type === "discard" && e.riichi);
    expect(ev[i + 1]).toEqual({ type: "riichiAccepted", seat: 3 });
    // File event 9 (the deadHand) sits one later in the GameLog, after the inserted stick.
    expect(ev[log.start!.event]).toMatchObject({ type: "deadHand" });
    expect(buildSteps(log)[startStep(buildSteps(log), log)]!.kind).toBe("deadHand");
  });

  it("puts no stick in when the declaring tile is won on", () => {
    const k = shouhai();
    delete k.start;
    k.rounds[0]!.events = ["0+3p", "0-9m", "1+5s", "1-5sR", { t: "agari", seat: 2, from: 1, tile: "5s", deltas: [0, -1000, 1000, 0] }];
    expect(parseKaiLog(k).rounds[0]!.events.some((e) => e.type === "riichiAccepted")).toBe(false);
  });

  it("applies a penalty and ends the round on it", () => {
    const k = shouhai();
    delete k.start;
    k.rounds[0]!.events = ["0+3p", "0-9m", { t: "penalty", seat: 1, deltas: [4000, -12000, 4000, 4000], why: "false ron", ends: true }];
    const steps = buildSteps(parseKaiLog(k));
    const p = steps.find((s) => s.kind === "penalty")!;
    expect(p.state.scores).toEqual([35000, 10000, 29000, 26000]);
    expect(steps.some((s) => s.kind === "end")).toBe(false);
  });

  it("ends a hand on a chombo, with the table's own words, and gives back the riichi stick", () => {
    const log = parseKaiLog(readJson("logs/chombo-sample.kai-log.json"));
    const steps = buildSteps(log);
    const p = steps.find((s) => s.kind === "penalty")!;
    expect(p.event).toMatchObject({ type: "penalty", ends: true, why: "chombo", text: "West calls a false ron on East's riichi tile" });
    // East's stick went out at the riichi and comes back in the deltas; the scores match the next round's.
    expect(p.state.scores).toEqual([29000, 27000, 17000, 27000]);
    expect(log.rounds[1]!.scores).toEqual(p.state.scores);
    // The replayed hand keeps its round and honba; its step ids stay apart from the first play's.
    const starts = steps.filter((s) => s.kind === "start").map((s) => s.id);
    expect(starts).toEqual(["E1-0", "E1-0~2"]);
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    expect(toKaiLog(log).rounds[0]!.events.at(-1)).toMatchObject({ t: "penalty", text: "West calls a false ron on East's riichi tile" });
  });

  it("marks a round the log stops in", () => {
    const k = shouhai();
    delete k.start;
    k.rounds[0]!.events = ["0+3p", "0-9m"];
    const steps = buildSteps(parseKaiLog(k));
    expect(steps.at(-1)!.kind).toBe("end");
  });
});

describe("unknown tiles", () => {
  function camera(): KaiLog {
    return {
      format: "kai-log",
      version: 1,
      players: 4,
      rounds: [
        {
          round: "E1",
          dora: "3p",
          haipai: [HANDS[0]!, HANDS[1]!, "?????????????", "?".repeat(13)],
          events: ["0+3p", "0-9m", "1+5p", "1-5p*", "2+?", "2-1s", "3+?", "3-2s*", "0+?", "0-1z", "1+?", "1-6p.", "2+?", "2-1s."],
        },
      ],
    };
  }

  it("replays draws and discards nobody saw, with tsumogiri unknown after an unseen draw", () => {
    const log = parseKaiLog(camera());
    const ev = log.rounds[0]!.events.filter((e) => e.type === "discard");
    expect(ev.map((e) => e.type === "discard" && e.tsumogiri)).toEqual([false, true, null, true, null, false, false]);
    const end = buildSteps(log).at(-1)!;
    expect(end.kind).toBe("end");
    // A known discard from an unseen hand uses up one unseen tile: seat 2 drew two and cut two.
    expect(end.state.hands[2]!.filter((t) => t === UNKNOWN)).toHaveLength(13);
    expect(end.state.hands[0]).toContain(UNKNOWN);
    expect(handReadable(end.state, 2)).toBe(false);
    expect(handCountIssue(end.state, 2)).toBeUndefined();
    // Scores weren't given.
    expect(end.state.scores.every(Number.isNaN)).toBe(true);
  });

  it("takes a tsumogiri of an unseen draw from the unseen tile, not a known copy", () => {
    const k = camera();
    // Seat 0 holds 1z, draws unseen, cuts 1z tsumogiri: the 1z in its hand stays.
    k.rounds[0]!.events = ["0+?", "0-1z*"];
    const end = buildSteps(parseKaiLog(k)).at(-1)!;
    expect(end.state.hands[0]).toContain(41);
    expect(end.state.hands[0]).not.toContain(UNKNOWN);
  });

  it("turns unknown tiles into the tiles shown, counting tiles already known", () => {
    const k = camera();
    k.rounds[0]!.events.push({ t: "show", seat: 2, tiles: "123m" }, { t: "show", seat: 0, tiles: "112m" });
    const end = buildSteps(parseKaiLog(k)).at(-1)!;
    expect(end.state.hands[2]!.filter((t) => t !== UNKNOWN).sort()).toEqual([11, 12, 13]);
    // Seat 0's 112m were already known: its one unknown tile (the unseen draw) stays unknown.
    expect(end.state.hands[0]!.filter((t) => t === UNKNOWN)).toHaveLength(1);
  });

  it("refuses to show more tiles than are unseen", () => {
    const k = camera();
    k.rounds[0]!.events.push({ t: "show", seat: 1, tiles: "777z" });
    expect(() => parseKaiLog(k)).toThrow(/round 0 \(E1\), event 14 .*no unseen tile left/);
  });
});

describe("honba value", () => {
  /** S2-1 with seat 3's riichi stick on the table: a 12000 ron off seat 2. */
  const ron = (deltas: number[], honba?: { ron: number; tsumo: number }) => {
    const k = shouhai();
    delete k.start;
    if (honba) k.rules = { ...k.rules, honba };
    k.rounds[0]!.events = ["0+3p", "0-9m", "1-4m", "2+7p", "2-7p*", "3+4z", "3-7zR", "0+2s", "0-2s*", "1+5s", "1-5s*", "2+6p", "2-6p*",
      { t: "agari", seat: 3, from: 2, tile: "6p", points: 12000, deltas }];
    return k;
  };
  it("reads the table's honba value and checks the win against it", () => {
    const log = parseKaiLog(ron([0, 0, -13500, 14500], { ron: 1500, tsumo: 500 }));
    expect(log.honba).toEqual({ ron: 1500, tsumo: 500 });
    expect(honbaPoints(log)).toEqual({ ron: 1500, tsumo: 500 });
    expect(toKaiLog(log).rules?.honba).toEqual({ ron: 1500, tsumo: 500 });
  });
  it("defaults to 100 a counter from each payer", () => {
    expect(honbaPoints(parseKaiLog(ron([0, 0, -12300, 13300])))).toEqual({ ron: 300, tsumo: 100 });
    expect(honbaPoints({ players: 3 })).toEqual({ ron: 200, tsumo: 100 });
  });
  it("refuses a win that doesn't add up, and says where", () => {
    expect(() => parseKaiLog(ron([0, 0, -13500, 14500]))).toThrow(/event 13 .*delta is 14500, but points 12000 \+ honba 300 \+ sticks 1000 = 13300 .*rules\.honba/);
    expect(() => parseKaiLog(ron([0, 0, -12300, 13300], { ron: 1500, tsumo: 500 }))).toThrow(/= 14500/);
  });
  it("refuses a honba value that isn't two counts", () => {
    const k = ron([0, 0, -12300, 13300]);
    (k.rules as Record<string, unknown>).honba = 1500;
    expect(() => parseKaiLog(k)).toThrow(/rules\.honba must be/);
  });
});

describe("rejected logs", () => {
  const withEvents = (events: KaiLog["rounds"][0]["events"]) => {
    const k = shouhai();
    delete k.start;
    k.rounds[0]!.events = events;
    return k;
  };
  it("a discard that isn't in a fully known hand", () => {
    expect(() => parseKaiLog(withEvents(["0+3p", "0-9s"]))).toThrow(/round 0 \(S2\), event 1 "0-9s": tile 9s not in hand/);
  });
  it("a fifth copy", () => {
    expect(() => parseKaiLog(withEvents(["0+5z", "0-5z*", "1+5z"]))).toThrow(/event 2 .*more than 4 copies of 5z/);
  });
  it("too many red fives", () => {
    expect(() => parseKaiLog(withEvents(["0+0m", "0-0m*", "1+0m"]))).toThrow(/more red 5m than rules.aka allows/);
  });
  it("a bad token or seat", () => {
    expect(() => parseKaiLog(withEvents(["0x3p"]))).toThrow(/not a token/);
    const k = shouhai();
    delete k.start;
    k.players = 3;
    k.rounds[0]!.haipai = HANDS.slice(0, 3);
    k.rounds[0]!.scores = [35000, 35000, 35000];
    k.rounds[0]!.events = ["3+3p"];
    expect(() => parseKaiLog(k)).toThrow(/seat 3 doesn't exist/);
  });
  it("a call with nothing to call", () => {
    expect(() => parseKaiLog(withEvents(["1p55s"]))).toThrow(/no discard to call/);
  });
  it("another version", () => {
    expect(() => parseKaiLog({ ...shouhai(), version: 2 as 1 })).toThrow(/version 2/);
  });
});

describe("schema", () => {
  const schema = JSON.parse(readFileSync(new URL("../../../docs/schema/kai-log.schema.json", import.meta.url), "utf8"));
  const pattern = new RegExp(schema.$defs.token.pattern);
  it("its token pattern accepts every token Kai writes", () => {
    for (const [, log] of [...t6Samples, ...tenhouFixtures()]) {
      for (const r of toKaiLog(log).rounds) for (const e of r.events) if (typeof e === "string") expect(e).toMatch(pattern);
    }
    for (const e of shouhai().rounds[0]!.events) if (typeof e === "string") expect(e).toMatch(pattern);
  });
  it("its token pattern refuses what Kai refuses", () => {
    for (const bad of ["0x3p", "4+3p", "0-3pRR", "0-", "0+8z", "0+5f", "0+3p4p"]) expect(bad).not.toMatch(pattern);
  });
  it("its mpsz pattern matches haipai", () => {
    const mpsz = new RegExp(schema.$defs.mpsz.pattern);
    for (const h of [...HANDS, "?????????????", "1129m?? 345p"]) expect(h).toMatch(mpsz);
    expect("E1").not.toMatch(mpsz);
  });
  it("lists the event objects Kai reads", () => {
    const kinds = schema.$defs.object.oneOf.map((d: { $ref: string }) => d.$ref.split("/").pop());
    expect(kinds.sort()).toEqual(
      ["draw", "discard", "riichi", "call", "ankan", "kakan", "kita", "dora", "agari", "ryuukyoku", "show", "deadHand", "penalty"].sort(),
    );
  });
});

describe("step ids", () => {
  it("count the file's events, so generators can name steps from the file alone", () => {
    const k = shouhai();
    const steps = buildSteps(parseKaiLog(k));
    // File event 6 is "3-7zR" (riichi: halves a and b); event 9 the deadHand, after the inserted stick.
    expect(steps.find((s) => s.kind === "riichi")!.id).toBe("S2-1.6a");
    expect(steps.find((s) => s.kind === "discard" && s.seat === 3)!.id).toBe("S2-1.6b");
    expect(steps.find((s) => s.kind === "deadHand")!.id).toBe("S2-1.9");
    expect(steps.find((s) => s.kind === "win")!.id).toBe("S2-1.14a");
  });
});

describe("sample kai-logs", () => {
  const files = readdirSync(DATA + "logs").filter((f) => f.endsWith(".kai-log.json"));
  it("exist", () => expect(files.length).toBeGreaterThan(0));
  for (const f of files) {
    it(`${f} reads and steps`, () => {
      const log = parseKaiLog(readJson("logs/" + f));
      const steps = buildSteps(log);
      expect(startStep(steps, log)).toBeGreaterThanOrEqual(0);
    });
  }
});
