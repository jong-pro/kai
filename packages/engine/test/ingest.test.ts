import { describe, expect, it } from "vitest";
import { decodeMeld, parseTenhou6, roundName, shanten, toCounts, walk, type GameLog } from "../src/index.ts";
import { reviewedGames, tenhouFixtures } from "./helpers.ts";

const all: [string, GameLog][] = [
  ...tenhouFixtures(),
  ...Object.entries(reviewedGames()).map(([n, g]) => [`review ${n}`, g.log] as [string, GameLog]),
];

describe.each(all)("%s", (_name, log) => {
  it("replays every round with consistent hands, completed agari hands and chained scores", () => {
    for (let ri = 0; ri < log.rounds.length; ri++) {
      let last;
      for (const { state, event } of walk(log, ri)) {
        last = state;
        if (event.type === "draw") {
          const melds = state.melds[event.seat]!.filter((m) => m.kind !== "kita").length;
          expect(state.hands[event.seat]!.length + 3 * melds).toBe(14);
        }
        if (event.type === "agari") {
          const hand = [...state.hands[event.seat]!];
          if (event.from !== event.seat) hand.push(event.winTile!);
          const melds = state.melds[event.seat]!.filter((m) => m.kind !== "kita").length;
          expect(shanten(toCounts(hand), melds).shanten, `${roundName(log.rounds[ri]!.round)} agari`).toBe(-1);
        }
      }
      const next = log.rounds[ri + 1];
      const end = log.rounds[ri]!.events.flatMap((e) => ("deltas" in e ? [e.deltas] : []));
      const after = last!.scores.map((x, i) => x + end.reduce((a, d) => a + d[i]!, 0));
      expect(after).toEqual(next ? next.scores : log.finalScores);
    }
  });
});

describe("fixture coverage", () => {
  it("includes 4p and sanma, calls, kans, kita and riichi", () => {
    const fx = tenhouFixtures().map(([, l]) => l);
    expect(new Set(fx.map((l) => l.players))).toEqual(new Set([3, 4]));
    const kinds = new Set(fx.flatMap((l) => l.rounds.flatMap((r) => r.events.map((e) => e.type + ("kind" in e ? ":" + e.kind : "")))));
    for (const k of ["call:chi", "call:pon", "call:daiminkan", "kan:ankan", "kan:kakan", "kita", "riichiAccepted", "dora", "ryuukyoku"]) {
      expect(kinds).toContain(k);
    }
  });
});

describe("decodeMeld", () => {
  const code = (id: number) => id; // identity: inspect 136-ids directly
  it("decodes a chi of 3-4-5m taking the 4m from kamicha", () => {
    // run starting at kind 2 (3m), called tile = index 1, copy offsets 0 → (2 * 3 + 1) << 10 | chi flag | from rel 3
    const m = ((2 * 3 + 1) << 10) | 0x4 | 3;
    const e = decodeMeld(0, m, 4, code);
    expect(e).toMatchObject({ type: "call", kind: "chi", called: 12, own: [8, 16], from: 3 });
  });
});

describe("tenhou6", () => {
  it("rejects malformed kyoku", () => {
    expect(() => parseTenhou6({ log: [[1, 2, 3]] })).toThrow();
  });
});
