import { describe, expect, it } from "vitest";
import { buildSteps, isRed, kind, projectOuts, tenpaiOptions, valueContext, type GameLog } from "../src/index.ts";
import { reviewedGames, tenhouFixtures } from "./helpers.ts";

let totalChecked = 0;
const all: [string, GameLog][] = [
  ...tenhouFixtures(),
  ...Object.entries(reviewedGames()).map(([n, g]) => [`review ${n}`, g.log] as [string, GameLog]),
];

describe.each(all)("%s", (_n, log) => {
  const steps = buildSteps(log);

  it("projects the platform's value for plain ron wins (no ura, ippatsu or last-tile yaku)", () => {
    let checked = 0;
    for (const w of steps.filter((s) => s.kind === "win")) {
      const e = w.event!;
      if (e.type !== "agari" || e.from === e.seat || !e.points) continue;
      const ids = (e.yaku ?? []).map((y) => y.id);
      if (["ura", "ura-dora", "ippatsu", "houtei", "chankan", "double-riichi"].some((x) => ids.includes(x))) continue;
      if ((e.yaku ?? []).some((y) => /ura/.test(y.id))) continue;
      // A projection scores the wait as a plain tile; a red five winning tile adds a han it can't foresee.
      if (isRed(e.winTile!)) continue;
      // The winner's hand as it stood while waiting: the table at the win (the winning tile is not in it yet).
      const opts = tenpaiOptions(w.state, e.seat);
      expect(opts.length, w.id).toBe(1);
      const wait = opts[0]!.waits.find((x) => kind(x.tile) === kind(e.winTile!));
      expect(wait, w.id).toBeDefined();
      const v = valueContext(w.state, e.seat).inRiichi ? wait!.riichi!.ron : wait!.dama.ron;
      expect(v?.points, `${w.id} ${ids.join(",")}`).toBe(e.points);
      checked++;
      totalChecked++;
    }
    return checked;
  });

  it("offers riichi only for closed hands not yet in riichi, and tenpai cuts really are tenpai", () => {
    for (const st of steps.filter((s) => s.kind === "draw").slice(0, 300)) {
      const seat = st.seat!;
      const vc = valueContext(st.state, seat);
      for (const o of tenpaiOptions(st.state, seat)) {
        expect(o.waits.length).toBeGreaterThan(0);
        for (const w of o.waits) expect(w.riichi !== undefined).toBe(vc.canRiichi || vc.inRiichi);
      }
    }
  });
});

describe("projectOuts", () => {
  it("lists tenpai-making draws for a 1-shanten hand, each with a tenpai option", () => {
    const { log, seat } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    let found = 0;
    for (const st of steps.filter((s) => s.kind === "discard" && s.seat === seat)) {
      const outs = projectOuts(st.state, seat, st.state.hands[seat]!);
      for (const o of outs) {
        expect(o.best.waits.length).toBeGreaterThan(0);
        expect(o.live).toBeGreaterThanOrEqual(0);
      }
      if (outs.length) found++;
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe("coverage", () => {
  it("compared real wins", () => expect(totalChecked).toBeGreaterThanOrEqual(5));
});
