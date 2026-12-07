import { buildSteps, findStep } from "@kai/engine";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OpenError, decodeShare, encodeShare, makeHash, openText, parseHash, parseLog, serialize, type Review } from "../src/review.ts";

const DATA = fileURLToPath(new URL("../../../data/", import.meta.url));
const t6 = readFileSync(DATA + "logs/" + readdirSync(DATA + "logs").find((f) => f.endsWith(".tenhou6.json"))!, "utf8");
const mjlog = readFileSync(DATA + "fixtures/tenhou/" + readdirSync(DATA + "fixtures/tenhou")[0]!, "utf8");

function sample(): Review {
  const r = openText(t6);
  const steps = buildSteps(parseLog(r.log));
  r.title = "Test review";
  r.reviewer = "Reviewer";
  r.pov = 2;
  r.annotations = [
    { id: "a1", step: steps[40]!.id, kind: "large", text: "Cut **9p** here: [E] is live.", preferred: { tile: "9p" }, widgets: [{ kind: "danger", against: [1, 3] }] },
    { id: "a2", step: steps[90]!.id, kind: "good", text: "Nice fold.", widgets: [{ kind: "efficiency" }, { kind: "blocks" }] },
  ];
  return r;
}

describe("opening", () => {
  it("opens a tenhou.net/6 log as a new, empty review", () => {
    const r = openText(t6);
    expect(r.format).toBe("kai-review");
    expect(r.annotations).toEqual([]);
    expect(parseLog(r.log).rounds.length).toBeGreaterThan(0);
  });

  it("opens a Tenhou viewer URL carrying the JSON, with the viewed seat", () => {
    const url = `https://tenhou.net/6/#json=${encodeURIComponent(t6.trim())}&tw=3`;
    const r = openText(url);
    expect(r.pov).toBe(3);
    expect(parseLog(r.log).rounds.length).toBeGreaterThan(0);
  });

  it("opens a bare log on the seat named 私, but a review on its saved seat", () => {
    const json = JSON.parse(t6);
    json.name[2] = "私";
    const r = openText(`https://tenhou.net/6/#json=${encodeURIComponent(JSON.stringify(json))}&tw=1`);
    expect(r.pov).toBe(2);
    expect(openText(JSON.stringify(json)).pov).toBe(2);
    r.pov = 3;
    expect(openText(serialize(r)).pov).toBe(3);
  });

  it("opens mjlog XML", () => {
    const r = openText(mjlog);
    expect("mjlog" in r.log).toBe(true);
    expect(parseLog(r.log).rounds.length).toBeGreaterThan(0);
  });

  it("explains what it can't open", () => {
    expect(() => openText("hello")).toThrow(OpenError);
    expect(() => openText('{"a":1}')).toThrow(/neither a Kai review nor a tenhou.net\/6 log/);
    expect(() => openText("https://tenhou.net/0/?log=2026110704gm-0001-0000-7d66651a&tw=0")).toThrow(/can't fetch/);
    expect(() => openText('{"format":"kai-review","version":9}')).toThrow(/version 9/);
  });
});

describe("review file", () => {
  it("round-trips: save → open gives the same review and the notes land on the same steps", () => {
    const r = sample();
    const back = openText(serialize(r));
    expect(back).toEqual(r);
    const steps = buildSteps(parseLog(back.log));
    for (const a of back.annotations) expect(findStep(steps, a.step)).toBeGreaterThan(0);
  });

  it("round-trips through a share link, compressed well below URL limits", async () => {
    const r = sample();
    const payload = await encodeShare(r);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(payload.length).toBeLessThan(serialize(r).length / 2);
    expect(await decodeShare(payload)).toEqual(r);
    const hash = makeHash("E2-0.37b", payload);
    expect(parseHash(hash)).toEqual({ step: "E2-0.37b", review: payload });
  });
});
