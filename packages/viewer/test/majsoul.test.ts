import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fetchMajsoulRecord, MajsoulFetchError, parseMajsoulLink, saveMajsoulToken } from "../src/majsoul.ts";
import { openInput } from "../src/review.ts";

const ID = "261230-0a1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9";
const LINK = `https://mahjongsoul.game.yo-star.com/?paipu=${ID}`;
const scramble = (account: number) => ((7 * account + 1117113) ^ 86216345) + 1358437;
const sample = readFileSync(fileURLToPath(new URL("../../../data/fixtures/majsoul/sample.res.b64", import.meta.url)), "utf8");
const answer = (body: BodyInit, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;

describe("Mahjong Soul links", () => {
  it("reads the game and whose seat it was shared from", () => {
    expect(parseMajsoulLink(`${LINK}_a${scramble(123456789)}`)).toEqual({ id: ID, account: 123456789 });
    expect(parseMajsoulLink(`look: ${LINK} nice`)).toEqual({ id: ID });
    expect(parseMajsoulLink(` ${ID}\n`)).toEqual({ id: ID });
    expect(parseMajsoulLink(`${LINK}_a5`)).toEqual({ id: ID });
  });
  it("knows an anonymised link, and ignores everything else", () => {
    expect(parseMajsoulLink("https://mahjongsoul.game.yo-star.com/?paipu=jlklqm-ssurvw7z-z2z9-61fc-i5f7-iikxmhkrghxu_a925_2")).toEqual({});
    expect(parseMajsoulLink("2026110704gm-0001-0000-7d66651a")).toBeUndefined();
    expect(parseMajsoulLink(`some text with ${ID} in it`)).toBeUndefined();
  });
});

describe("fetching from log.jong.pro", () => {
  it("sends the cookie, and only the game id", async () => {
    let seen: [string, RequestInit] | undefined;
    const record = await fetchMajsoulRecord(ID, (async (url: string, init: RequestInit) => {
      seen = [url, init];
      return new Response(new Uint8Array([1, 2]));
    }) as unknown as typeof fetch);
    expect(record).toEqual(new Uint8Array([1, 2]));
    expect(seen).toEqual([`https://log.jong.pro/api/majsoul/${ID}`, { credentials: "include" }]);
  });
  it("asks to wait or for a token, and explains the rest", async () => {
    await expect(openInput(LINK, answer('{"error":"wait","wait":42}', 429))).rejects.toMatchObject({ kind: "wait", wait: 42 });
    await expect(openInput(LINK, answer('{"error":"token"}', 409))).rejects.toMatchObject({ kind: "token" });
    await expect(openInput(LINK, answer("{}", 403))).rejects.toThrow(/isn't open to everyone/);
    await expect(openInput(LINK, answer("{}", 404))).rejects.toThrow(/no game/);
    await expect(openInput(LINK, answer("{}", 502))).rejects.toThrow(/Try again/);
    await expect(openInput(LINK, (async () => { throw new TypeError("blocked"); }) as unknown as typeof fetch)).rejects.toThrow(/Try again/);
    await expect(openInput(LINK.replace("2612", "x612"), answer(""))).rejects.toThrow(/anonymised/);
    await expect(openInput(LINK, answer(Buffer.from(sample, "base64").subarray(0, 500)))).rejects.toThrow(/didn't replay/);
  });
  it("saves a pasted token, refusing what isn't one", async () => {
    let sent: RequestInit | undefined;
    const ok = (async (_: string, init: RequestInit) => ((sent = init), new Response("{}"))) as unknown as typeof fetch;
    expect(await saveMajsoulToken('{\n "token": "abc" }', ok)).toBe(true);
    expect(sent).toMatchObject({ method: "POST", credentials: "include", body: '{"token":"abc"}' });
    expect(await saveMajsoulToken("abc", ok)).toBe(false);
    expect(await saveMajsoulToken("{}", answer("{}", 400))).toBe(false);
    await expect(saveMajsoulToken("{}", answer("{}", 403))).rejects.toBeInstanceOf(MajsoulFetchError);
  });
});
