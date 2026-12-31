import { buildSteps, findStep } from "@kai/engine";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { describeBlocks } from "../src/describe.ts";
import { firstNoteStep, OpenError, openInput, decodeShare, encodeShare, makeHash, openText, parseHash, parseLog, reviewTenhou6, serialize, type Review } from "../src/review.ts";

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
    { id: "a1", step: steps[40]!.id, kind: "large", text: "Cut **9p** here: [E] is live.", preferred: { tile: "9p" }, widgets: [{ kind: "efficiency" }] },
    { id: "a2", step: steps[90]!.id, kind: "good", text: "Nice fold.", widgets: [{ kind: "efficiency" }, { kind: "value" }] },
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

  it("joins hands pasted one per line (viewer links or JSON) into one game, in round order", () => {
    const json = JSON.parse(t6);
    const one = (r: unknown) => JSON.stringify({ ...json, log: [r] });
    const rounds = json.log as unknown[];
    const lines = rounds.map((r, i) => (i % 2 ? one(r) : `https://tenhou.net/5/#json=${one(r)}`));
    lines.reverse();
    lines.push(lines[0]!); // a hand given twice
    const r = openText(lines.join("\n"));
    expect((r.log as { log: unknown[] }).log).toEqual(rounds);
    expect(parseLog(r.log).rounds.length).toBe(rounds.length);
  });

  it("refuses hands from another game in one paste", () => {
    const json = JSON.parse(t6);
    const a = JSON.stringify({ ...json, log: [json.log[0]] });
    const b = JSON.stringify({ ...json, name: ["W", "X", "Y", "Z"], log: [json.log[1]] });
    expect(() => openText(`${a}\n${b}`)).toThrow(/Line 2/);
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

  it("drops retired widgets from older reviews and keeps the rest of the note", () => {
    const r = JSON.parse(serialize(sample()));
    r.annotations[0].widgets = [{ kind: "danger", against: [1, 3] }, { kind: "blocks" }, { kind: "value" }];
    const a = openText(JSON.stringify(r)).annotations[0]!;
    expect(a.widgets).toEqual([{ kind: "value" }]);
    expect(a.text).toContain("Cut **9p**");
  });

  it("explains what it can't open", () => {
    expect(() => openText("hello")).toThrow(OpenError);
    expect(() => openText('{"a":1}')).toThrow(/neither a Kai review nor a tenhou.net\/6 log/);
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

describe("where a shared review opens", () => {
  it("is the first note in game order, whatever order they were written in", () => {
    const r = sample();
    const first = r.annotations[0]!.step;
    r.annotations.reverse();
    expect(firstNoteStep(r)).toBe(first);
  });
  it("skips notes whose step isn't in the log, and is unset without notes", () => {
    const r = sample();
    r.annotations[0]!.step = "nowhere";
    expect(firstNoteStep(r)).toBe(r.annotations[1]!.step);
    r.annotations = [];
    expect(firstNoteStep(r)).toBeUndefined();
  });
  it("a link without a move carries just the review", () => {
    expect(makeHash(undefined, "PAYLOAD")).toBe("#r=PAYLOAD");
  });
});

describe("Tenhou fetching", () => {
  const fixtureId = readdirSync(DATA + "fixtures/tenhou")[0]!.replace(".mjlog", "");
  const calls: string[] = [];
  const fakeFetch = (async (url: string) => {
    calls.push(url);
    return url.endsWith(fixtureId) ? new Response(mjlog) : new Response("", { status: 404 });
  }) as unknown as typeof fetch;
  const offline = (async () => {
    throw new Error("offline");
  }) as unknown as typeof fetch;

  it("fetches the whole game for a Tenhou link, with its seat and hand", async () => {
    const { review, round } = await openInput(`https://tenhou.net/0/?log=${fixtureId}&tw=2&ts=3`, fakeFetch);
    expect(calls.at(-1)).toBe(`https://tenhou.net/0/log/?${fixtureId}`);
    expect(review.pov).toBe(2);
    expect(round).toBe(3);
    expect(review.title).toContain(fixtureId);
    expect(parseLog(review.log).rounds.length).toBeGreaterThan(1);
  });

  it("fetches for a bare game id", async () => {
    const { review } = await openInput(fixtureId, fakeFetch);
    expect("mjlog" in review.log).toBe(true);
  });

  it("swaps a one-hand export naming its Tenhou game for the whole game, starting on that hand", async () => {
    const json = JSON.parse(t6);
    json.log = [json.log[0]];
    json.ref = fixtureId;
    const { review, round, note } = await openInput(JSON.stringify(json), fakeFetch);
    expect(parseLog(review.log).rounds.length).toBeGreaterThan(1);
    expect(round).toBe(0);
    expect(note).toMatch(/whole game/);
    const fallback = await openInput(JSON.stringify(json), offline);
    expect(parseLog(fallback.review.log).rounds.length).toBe(1);
    expect(fallback.note).toMatch(/only one hand/);
  });

  it("opens a log inlined in Kai's own URL hash, as Tenhou's viewer takes it, or a game id there", async () => {
    const json = `#json=${encodeURIComponent(t6.trim())}&tw=3&ts=1`;
    expect(parseHash(json).open).toBe(json);
    const inl = await openInput(parseHash(json).open!, offline);
    expect(inl.review.pov).toBe(3);
    expect(inl.round).toBe(1);
    const game = await openInput(parseHash(`#log=${fixtureId}&tw=1&ts=2`).open!, fakeFetch);
    expect(calls.at(-1)).toBe(`https://tenhou.net/0/log/?${fixtureId}`);
    expect([game.review.pov, game.round]).toEqual([1, 2]);
    expect(parseHash("#s=E1-0.3&r=abc")).toEqual({ step: "E1-0.3", review: "abc" });
  });

  it("explains a game Tenhou doesn't have, or can't be reached", async () => {
    await expect(openInput("2026010100gm-0000-0000-00000000", fakeFetch)).rejects.toThrow(/no game/);
    await expect(openInput(fixtureId, offline)).rejects.toThrow(/Couldn't reach Tenhou/);
  });
});

describe("short link hashes (D-024)", () => {
  it("reads the code from #l= and keeps the step", () => {
    expect(parseHash("#s=E2-0.37b&l=Ab3dEf9")).toMatchObject({ step: "E2-0.37b", short: "Ab3dEf9", review: undefined });
  });
  it("writes the code in place of the long review", () => {
    expect(makeHash("E1-0", "PAYLOAD", "Ab3dEf9")).toBe("#s=E1-0&l=Ab3dEf9");
    expect(makeHash("E1-0", "PAYLOAD")).toBe("#s=E1-0&r=PAYLOAD");
  });
  it("stores exactly what a long link carries after '#'", () => {
    const stored = makeHash("E2-0.37b", "abc_DEF-123").slice(1);
    expect(stored).toMatch(/^(s=[A-Za-z0-9.-]{1,40}&)?r=[A-Za-z0-9_-]+$/); // the server's check (short_link_create)
    expect(parseHash("#" + stored)).toMatchObject({ step: "E2-0.37b", review: "abc_DEF-123" });
  });
});

describe("kai-log", () => {
  const kai = readFileSync(DATA + "logs/shouhai-sample.kai-log.json", "utf8");
  it("opens as a new review titled from the log", () => {
    const r = openText(kai);
    expect(r.title).toBe("Shouhai sample");
    expect(r.annotations).toEqual([]);
    expect(parseLog(r.log).source.platform).toBe("otb");
  });
  it("opens from a #json= link as Tenhou logs do", async () => {
    const { review } = await openInput(`https://kai.jong.pro/#json=${encodeURIComponent(kai)}&tw=3`);
    expect(review.pov).toBe(3);
    expect(parseLog(review.log).rounds[0]!.events.some((e) => e.type === "deadHand")).toBe(true);
  });
  it("survives a share link with a note on a step named from the file", async () => {
    const r = openText(kai);
    r.annotations = [{ id: "a1", step: "S2-1.2", kind: "large", text: "Discarded without drawing.", widgets: [] }];
    const back = await decodeShare(await encodeShare(r));
    expect(back).toEqual(r);
    expect(findStep(buildSteps(parseLog(back.log)), "S2-1.2")).toBeGreaterThan(0);
  });
  it("reports a bad kai-log with the round and event", () => {
    const bad = JSON.parse(kai);
    bad.rounds[0].events[1] = "0-9s";
    expect(() => openText(JSON.stringify(bad))).toThrow(/round 0 \(S2\), event 1 "0-9s"/);
  });
});

describe("copying as tenhou.net/6", () => {
  const load = (f: string) => openText(readFileSync(fileURLToPath(new URL(`../../../data/logs/${f}`, import.meta.url)), "utf8"));
  it("copies the game under the review's names, and it opens again", () => {
    const r = load("open-riichi-sample.tenhou6.json");
    r.players = [{ name: "Reviewed" }];
    const { out } = reviewTenhou6(r);
    const again = openText(JSON.stringify(out.json));
    expect(parseLog(again.log).names).toEqual(["Reviewed", "South", "West", "North"]);
  });
  it("says why it can't, hand by hand", () => {
    const { log, out } = reviewTenhou6(load("shouhai-sample.kai-log.json"));
    expect(out.json).toBeUndefined();
    expect(describeBlocks(log, out.blocks!)).toMatch(/^This game can't.*\nS2-1: South has too few tiles \(shouhai\)/);
  });
});
