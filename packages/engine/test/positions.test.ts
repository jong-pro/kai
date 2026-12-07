import { describe, expect, it } from "vitest";
import {
  buildSteps,
  dangerTable,
  efficiency,
  formatTiles,
  kind,
  parseTiles,
  positionAt,
  shanten,
  tileName,
  toCounts,
  visibleCounts,
  type Phase,
} from "../src/index.ts";
import { readJson, reviewedGames } from "./helpers.ts";

const games = reviewedGames();
/** First tile named in a case's `actual`, e.g. "4z (North, dora)" → 44, "8p (tsumogiri)" → 28. */
const actualTile = (s: string) => parseTiles(s.match(/^[0-9][mpsz]/)?.[0] ?? "")[0];

describe("eval cases", () => {
  const cases = Object.entries(games).flatMap(([n, g]) => g.cases.map((c) => [c.id, Number(n), c] as const));
  it.each(cases)("%s resolves to a position consistent with its action", (_id, n, c) => {
    const { log, seat } = games[n]!;
    const turn = Math.max(1, c.turn);
    const phase = c.phase as Phase;
    const s = positionAt(log, { round: c.round, honba: c.honba, seat, turn, phase });
    expect(s.hands[seat]!.length + 3 * s.melds[seat]!.length).toBeGreaterThanOrEqual(13);
    const t = c.actual ? actualTile(c.actual) : undefined;
    if (c.decision === "discard" && t !== undefined) {
      const pond = s.ponds[seat]!;
      if (phase === "after-discard") expect(kind(pond[pond.length - 1]!.tile)).toBe(kind(t));
      if (phase === "decision") expect(s.hands[seat]!.map(kind)).toContain(kind(t));
    }
  });
});

describe("owner's claims, computed", () => {
  const { log, seat } = games[2]!;

  it("R2 S3 turn 9: cutting 2p/5p/8p accepts 33 tiles, cutting 6m 22", () => {
    const s = positionAt(log, { round: "S3", seat, turn: 9, phase: "decision" });
    const table = efficiency(s.hands[seat]!, s.melds[seat]!.length, visibleCounts(s, seat));
    const by = Object.fromEntries(table.map((o) => [tileName(o.discard), o]));
    for (const t of ["2p", "5p", "8p"]) expect(by[t]!.acceptance.count).toBe(33);
    expect(by["6m"]!.acceptance.count).toBe(22);
    expect(new Set(table.map((o) => o.shanten))).toEqual(new Set([1, 2]));
  });

  it("R2 E2 turn 12: two riichis; 4p is genbutsu to kamicha but half-suji to the new (ippatsu) riichi", () => {
    const s = positionAt(log, { round: "E2", seat, turn: 12, phase: "decision" });
    const shimocha = (seat + 1) % 4;
    const kamicha = (seat + 3) % 4;
    expect(s.riichi[shimocha]?.ippatsu).toBe(true);
    expect(s.riichi[kamicha]?.ippatsu).toBe(false);
    const row = dangerTable(s, seat).rows.find((r) => r.name === "4p")!;
    const vs = Object.fromEntries(row.facts.map((f) => [f.relative, f]));
    expect(vs.kamicha!.category).toBe("genbutsu");
    expect(vs.shimocha!.category).toBe("half-suji");
    expect(vs.shimocha!.rms?.percent).toBe(7.0);
  });

  it("R2 E2: 7m's only suji against shimocha is their riichi tile (RiichiBook: counts as non-suji)", () => {
    const s = positionAt(log, { round: "E2", seat, turn: 14, phase: "decision" });
    const row = dangerTable(s, seat).rows.find((r) => r.name === "7m")!;
    const vs = Object.fromEntries(row.facts.map((f) => [f.relative, f]));
    expect(vs.kamicha!.category).toBe("suji");
    expect(vs.shimocha!.category).toBe("non-suji");
    expect(vs.shimocha!.sides[0]!.state).toBe("suji-of-riichi-tile");
  });

  it("R2 E2 turn 14: 8p (the tsumogiri) is genbutsu only to kamicha", () => {
    const s = positionAt(log, { round: "E2", seat, turn: 14, phase: "decision" });
    const row = dangerTable(s, seat).rows.find((r) => r.name === "8p")!;
    const vs = Object.fromEntries(row.facts.map((f) => [f.relative, f]));
    expect(vs.kamicha!.genbutsu).toBe("passed-after-riichi");
    expect(vs.shimocha!.category).toBe("non-suji");
  });
});

describe("shanten basics", () => {
  it.each([
    ["123m 456p 789s 111z 22z", -1],
    ["123m 456p 789s 111z 2z", 0],
    ["1122334455667z", 0],
    ["19m 19p 19s 1234567z", 0],
    ["147m 258p 369s 1234z", 6],
    ["123m 456p 789s 12p 45s", 1],
  ] as const)("%s → %i", (hand, want) => {
    expect(shanten(toCounts(parseTiles(hand))).shanten).toBe(want);
  });
});

describe("fresh tiles", () => {
  it("a tile is fresh until anyone discards a copy, called discards included", () => {
    const { log, seat } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    for (const st of steps.filter((s) => s.kind === "draw" && s.seat === seat)) {
      for (const row of dangerTable(st.state, seat).rows) {
        const cut = st.state.ponds.some((p) => p.some((d) => kind(d.tile) === kind(row.tile)));
        for (const f of row.facts) expect(f.fresh).toBe(!cut);
      }
    }
  });
});
