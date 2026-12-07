import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseMjlog, parseTenhou6, type GameLog } from "../src/index.ts";

export const DATA = fileURLToPath(new URL("../../../data/", import.meta.url));

export const readJson = (rel: string) => JSON.parse(readFileSync(DATA + rel, "utf8"));

export function tenhouFixtures(): [string, GameLog][] {
  const dir = DATA + "fixtures/tenhou/";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".mjlog"))
    .map((f) => [f, parseMjlog(readFileSync(dir + f, "utf8"), f.replace(".mjlog", ""))]);
}

/** The two reviewed Mahjong Soul games with the reviewed seat, keyed by review number. */
export function reviewedGames(): Record<number, { log: GameLog; seat: number; cases: any[] }> {
  const out: Record<number, { log: GameLog; seat: number; cases: any[] }> = {};
  for (const [n, file] of [
    [1, "majsoul-261127-55d3162f.json"],
    [2, "majsoul-261127-a2ac0472.json"],
  ] as const) {
    const review = readJson("reviews/" + file);
    const log = parseTenhou6(readJson(review.source.log_file.replace(/^data\//, "")), "majsoul");
    out[n] = { log, seat: review.source.reviewed_seat, cases: review.cases };
  }
  return out;
}
