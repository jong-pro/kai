import { describe, expect, it } from "vitest";
import { timelineScale } from "../src/timeline.ts";

describe("timeline scale", () => {
  const events = [10, 12, 13, 14, 300, 302, 900];
  const s = timelineScale(1000, events, 600, 6);

  it("spans the width, in order", () => {
    expect(s.x(0)).toBeCloseTo(0);
    expect(s.x(999)).toBeCloseTo(600);
    for (let i = 1; i < 1000; i++) expect(s.x(i)).toBeGreaterThanOrEqual(s.x(i - 1));
  });

  it("keeps neighbouring events at least the gap apart", () => {
    for (let k = 1; k < events.length; k++) expect(s.x(events[k]!) - s.x(events[k - 1]!)).toBeGreaterThanOrEqual(6 - 1e-9);
  });

  it("maps x back to the step", () => {
    for (const i of [0, 10, 13, 150, 302, 999]) expect(s.at(s.x(i))).toBe(i);
  });

  it("shrinks the gap when the events can't all fit", () => {
    const many = Array.from({ length: 100 }, (_, i) => i * 3);
    const t = timelineScale(300, many, 200, 10);
    expect(t.gap).toBeLessThan(10);
    expect(t.x(299)).toBeCloseTo(200);
  });
});
