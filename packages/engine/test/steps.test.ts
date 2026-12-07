import { describe, expect, it } from "vitest";
import { actionAt, tenpaiNote, buildSteps, callChance, decisionState, findStep, isDecisionOf, isMoveOf, kind, playerActions, shanten, toCounts, type GameLog } from "../src/index.ts";
import { reviewedGames, tenhouFixtures } from "./helpers.ts";

const all: [string, GameLog][] = [
  ...tenhouFixtures(),
  ...Object.entries(reviewedGames()).map(([n, g]) => [`review ${n}`, g.log] as [string, GameLog]),
];

describe.each(all)("%s", (_name, log) => {
  const steps = buildSteps(log);

  it("has unique ids, one start per round, and indexes in order", () => {
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    expect(steps.filter((s) => s.kind === "start").length).toBe(log.rounds.length);
    steps.forEach((s, i) => expect(s.index).toBe(i));
    for (const s of steps) expect(findStep(steps, s.id)).toBe(s.index);
  });

  it("gives every event a step except dora flips and riichi acceptance; riichi and wins get two", () => {
    log.rounds.forEach((r, ri) => {
      const own = steps.filter((s) => s.roundIndex === ri && s.kind !== "start").length;
      const ev = r.events;
      const expected =
        ev.filter((e) => e.type !== "dora" && e.type !== "riichiAccepted").length +
        ev.filter((e) => (e.type === "discard" && e.riichi) || e.type === "agari").length;
      expect(own).toBe(expected);
    });
  });

  it("shows riichi in Tenhou's order: callout with the tile in hand, tile in the pond, stick on the next step", () => {
    for (const a of steps.filter((s) => s.kind === "riichi")) {
      const b = steps[a.index + 1]!;
      expect(a.id.endsWith("a") && b.id === a.id.slice(0, -1) + "b").toBe(true);
      expect(a.callout).toBe("Riichi");
      expect(a.state.hands[a.seat!]!.includes(a.tile!)).toBe(true);
      expect(b.kind).toBe("discard");
      expect(b.state.ponds[a.seat!]!.at(-1)!.riichi).toBe(true);
      expect(b.state.sticks).toBe(a.state.sticks);
      const next = steps[b.index + 1]!;
      if (next.kind !== "win" && next.kind !== "start") {
        expect(next.state.sticks).toBe(b.state.sticks + 1);
        expect(next.state.riichi[a.seat!]!.accepted).toBe(true);
      }
    }
  });

  it("calls follow the discard they take, with the tile marked called", () => {
    for (const c of steps.filter((s) => s.kind === "call")) {
      const prev = steps[c.index - 1]!;
      expect(prev.kind).toBe("discard");
      const e = c.event!;
      if (e.type !== "call") throw new Error();
      expect(kind(prev.tile!)).toBe(kind(e.called));
      expect(c.state.ponds[e.from]!.at(-1)!.called).toBe(true);
      expect(c.callout).toBe(e.kind === "chi" ? "Chi" : e.kind === "pon" ? "Pon" : "Kan");
    }
  });

  it("wins come as callout then result, with the winner revealed", () => {
    for (const w of steps.filter((s) => s.kind === "win")) {
      const r = steps[w.index + 1]!;
      expect(r.kind).toBe("result");
      expect(r.id).toBe(w.id.slice(0, -1) + "b");
      expect(w.reveal).toEqual([w.seat]);
      const e = w.event!;
      if (e.type !== "agari") throw new Error();
      expect(w.callout).toBe(e.from === e.seat ? "Tsumo" : "Ron");
    }
  });

  it("a closed kan shows its new dora indicator on the kan step", () => {
    for (const k of steps.filter((s) => s.kind === "kan" && s.event!.type === "kan" && s.event!.kind === "ankan")) {
      expect(k.state.doraIndicators.length).toBe(steps[k.index - 1]!.state.doraIndicators.length + 1);
    }
  });

  it("an exhaustive draw reveals the tenpai hands", () => {
    for (const d of steps.filter((s) => s.kind === "ryuukyoku" && s.state.wallLeft === 0)) {
      const e = d.event!;
      if (e.type !== "ryuukyoku") throw new Error();
      // Tenpai players receive (or pay less): the deltas' sign must agree with the reveal unless all/none tenpai.
      const up = e.deltas.flatMap((x, i) => (x > 0 ? [i] : []));
      if (up.length) for (const s of up) expect(d.reveal).toContain(s);
    }
  });
});

describe("step ids", () => {
  it("are readable round-honba.event ids", () => {
    const { log } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    expect(steps[0]!.id).toBe("E1-0");
    expect(steps[1]!.id).toBe("E1-0.0");
    expect(steps[1]!.kind).toBe("draw");
    expect(steps.some((s) => /^E\d-\d\.\d+a$/.test(s.id) && s.kind === "riichi")).toBe(true);
  });
});

describe("isMoveOf", () => {
  it("covers a seat's own moves only, never round starts or draws", () => {
    const { log, seat } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    const own = steps.filter((s) => isMoveOf(s, seat));
    expect(own.length).toBeGreaterThan(0);
    for (const s of own) expect(s.seat).toBe(seat);
    for (const s of steps.filter((s) => s.kind === "start" || s.kind === "ryuukyoku")) expect(isMoveOf(s, seat)).toBe(false);
    expect(steps.some((s) => s.kind === "discard" && s.seat !== seat && !isMoveOf(s, seat))).toBe(true);
  });
});

describe("playerActions", () => {
  it.each(all)("%s: every own step belongs to exactly one action, and turns end in a discard or a win", (_n, log) => {
    const steps = buildSteps(log);
    for (let ri = 0; ri < log.rounds.length; ri++) {
      for (let seat = 0; seat < log.players; seat++) {
        const acts = playerActions(steps, ri, seat).filter((a) => a.parts[0]!.verb !== "pass");
        const own = steps.filter((s) => s.roundIndex === ri && isMoveOf(s, seat)).map((s) => s.index);
        expect(acts.flatMap((a) => a.steps).sort((a, b) => a - b)).toEqual(own);
        for (const a of acts) {
          const last = a.parts.at(-1)!.verb;
          const roundEnds = a.steps.at(-1) === own.at(-1);
          if (!roundEnds) expect(["discard", "tsumo", "ron"]).toContain(last);
          if (last === "discard") {
            expect(a.shantenAfter).toBeDefined();
            // A turn improves the hand by at most one shanten per tile it takes in (replacement draws included).
            const takes = a.parts.filter((p) => ["draw", "chi", "pon"].includes(p.verb) || (p.verb === "kan" && a.parts[0] === p)).length;
            expect(a.shantenAfter!).toBeGreaterThanOrEqual(a.shantenBefore! - takes);
          }
          if (a.parts.some((p) => p.verb === "riichi")) expect(a.shantenAfter).toBe(0);
        }
      }
    }
  });

  it("labels a riichi turn and a win", () => {
    const { log } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    const r = steps.find((s) => s.kind === "riichi")!;
    const act = actionAt(steps, r.index, r.seat!)!;
    expect(act.parts.map((p) => p.verb)).toEqual(["draw", "riichi", "discard"]);
    const w = steps.find((s) => s.kind === "win")!;
    const win = actionAt(steps, w.index, w.seat!)!;
    expect(["tsumo", "ron"]).toContain(win.parts.at(-1)!.verb);
    expect(win.steps).toContain(w.index + 1);
  });
});

describe("decisions", () => {
  it.each(all)("%s: draws are never decisions; every action has one; actual calls and rons had a chance", (_n, log) => {
    const steps = buildSteps(log);
    for (let seat = 0; seat < log.players; seat++) {
      for (const st of steps) {
        if (st.kind === "draw" || st.kind === "start" || st.kind === "result" || st.kind === "riichi") expect(isDecisionOf(st, seat)).toBe(false);
        if ((st.kind === "call" || (st.kind === "win" && st.event?.type === "agari" && st.event.from !== st.seat)) && st.seat === seat) {
          // The discard just before it (skipping other winners of a double ron) offered the chance.
          let j = st.index - 1;
          while (steps[j]!.kind !== "discard") j--;
          const c = callChance(steps[j]!, seat)!;
          expect(c, st.id).toBeDefined();
          const e = st.event!;
          if (e.type === "call") expect(c[e.kind === "daiminkan" ? "kan" : e.kind], st.id).toBe(true);
          else expect(c.ron, st.id).toBe(true);
        }
      }
      for (let ri = 0; ri < log.rounds.length; ri++) {
        for (const a of playerActions(steps, ri, seat)) {
          expect(a.steps).toContain(a.decision);
          const d = steps[a.decision]!;
          if (a.parts[0]!.verb === "draw" && a.parts.at(-1)!.verb === "discard" && !a.parts.some((p) => p.verb === "kan" || p.verb === "kita")) expect(d.kind).toBe("discard");
        }
      }
    }
  });

  it("a discard's decision position is the hand before the discard", () => {
    const { log, seat } = reviewedGames()[2]!;
    const steps = buildSteps(log);
    const d = steps.find((s) => s.kind === "discard" && s.seat === seat)!;
    const before = decisionState(steps, d.index);
    expect(before.hands[seat]!.length).toBe(d.state.hands[seat]!.length + 1);
    expect(shanten(toCounts(before.hands[seat]!), 0).shanten).toBeLessThanOrEqual(8);
  });
});

describe("tenpai notes", () => {
  it.each(all)("%s: best is never worse than the actual cut; riichi turns reach tenpai unless already there", (_n, log) => {
    const steps = buildSteps(log);
    for (let ri = 0; ri < log.rounds.length; ri++)
      for (let seat = 0; seat < log.players; seat++)
        for (const a of playerActions(steps, ri, seat)) {
          if (a.shantenAfter === undefined) continue;
          expect(a.shantenBest!).toBeLessThanOrEqual(a.shantenAfter);
          const note = tenpaiNote(a);
          if (a.parts.some((p) => p.verb === "riichi")) expect(note === "tenpai" || a.shantenBefore === 0).toBe(true);
          if (note === "tenpai declined") expect(a.shantenAfter).toBeGreaterThan(0);
        }
  });
});
