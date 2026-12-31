/**
 * The review file (reviewer.md, "Files and sharing"): one JSON document holding the log and the annotations.
 * Opening accepts a review, a tenhou.net/6 JSON log (or a Tenhou viewer URL carrying one), or Tenhou mjlog XML.
 */
import { buildSteps, exportTenhou6, isKaiLog, MajsoulSanma, parseKaiLog, parseMajsoulRecord, parseMjlog, parseTenhou6, type GameLog, type KaiLog, type Tenhou6, type Tenhou6Export } from "@kai/engine";
import { m } from "./i18n.ts";
import { fetchMajsoulRecord, MajsoulFetchError, parseMajsoulLink, type MajsoulLink } from "./majsoul.ts";

export type NoteKind = "small" | "medium" | "large" | "good";
export const NOTE_KINDS: NoteKind[] = ["small", "medium", "large", "good"];
export const SIZE_RANK: Record<NoteKind, number> = { small: 1, medium: 2, large: 3, good: 0 };

export type PreferredAction = "call" | "skip call" | "riichi" | "dama";
export const PREFERRED_ACTIONS: PreferredAction[] = ["call", "skip call", "riichi", "dama"];

export type Widget =
  | { kind: "efficiency" }
  | { kind: "value" };

export interface Annotation {
  id: string;
  /** Step id, e.g. "E2-0.37b". */
  step: string;
  kind: NoteKind;
  text: string;
  /** The reviewer's choice: a tile name ("9p", "0m", "Wh") or an action. */
  preferred?: { tile?: string; action?: PreferredAction };
  widgets: Widget[];
}

/** The log as given: tenhou.net/6 JSON, mjlog XML text, or a kai-log (docs/kai-log.md). */
export type RawLog = Tenhou6 | { mjlog: string } | KaiLog;

export interface Review {
  format: "kai-review";
  version: 1;
  title: string;
  reviewer: string;
  /** YYYY-MM-DD. */
  created: string;
  /** The viewed seat. */
  pov: number;
  /** Open all hands by default. */
  handsOpen: boolean;
  log: RawLog;
  annotations: Annotation[];
  /** Per seat: a display name in place of the log's, and a picture for the player's badge. */
  players?: PlayerInfo[];
}

export interface PlayerInfo {
  name?: string;
  /** An https:// image URL. */
  picture?: string;
}

export const NAME_MAX = 40;
export const PICTURE_MAX = 500;

/** A picture URL Kai will load: https only, no quotes or spaces, at most PICTURE_MAX characters. */
export function safePicture(u: string | undefined): string | undefined {
  return u && u.length <= PICTURE_MAX && /^https:\/\/[^\s"'<>()\\]+$/i.test(u) ? u : undefined;
}

/** The log with the review's player names in place of its own. */
export function withNames(log: GameLog, players: PlayerInfo[] | undefined): GameLog {
  if (!players?.some((p) => p?.name)) return log;
  return { ...log, names: log.names.map((n, i) => players[i]?.name?.trim() || n) };
}

function cleanPlayers(x: unknown): PlayerInfo[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out = x.slice(0, 4).map((p) => {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.slice(0, NAME_MAX) : undefined;
    const picture = typeof o.picture === "string" ? safePicture(o.picture) : undefined;
    return { ...(name ? { name } : {}), ...(picture ? { picture } : {}) };
  });
  return out.some((p) => p.name || p.picture) ? out : undefined;
}

export function parseLog(raw: RawLog): GameLog {
  if ("mjlog" in raw) return parseMjlog(raw.mjlog);
  if (isKaiLog(raw)) return parseKaiLog(raw);
  return parseTenhou6(raw);
}

/** The review's game as a tenhou.net/6 log, under the names the review shows, or why it can't be one (D-038). */
export function reviewTenhou6(r: Review): { log: GameLog; out: Tenhou6Export } {
  const log = withNames(parseLog(r.log), r.players);
  const raw = "mjlog" in r.log || isKaiLog(r.log) ? undefined : r.log;
  return { log, out: exportTenhou6(log, raw, r.title) };
}

const today = () => new Date().toISOString().slice(0, 10);

export function newReview(log: RawLog, pov = 0): Review {
  const t6 = log as Tenhou6 & { title?: string[] };
  const title = "mjlog" in log ? "Tenhou game" : isKaiLog(log) ? log.title || "Game" : t6.title?.filter(Boolean).join(" ") || t6.ref || "Game";
  return { format: "kai-review", version: 1, title, reviewer: "", created: today(), pov, handsOpen: false, log, annotations: [] };
}

export class OpenError extends Error {}

/** A Tenhou game id, e.g. 2026110704gm-0001-0000-7d66651a. */
const TENHOU_ID = /\b(\d{10}gm-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{8})\b/;

/** Tenhou serves a game's full record (mjlog XML) to any page (Access-Control-Allow-Origin: *). */
export async function fetchTenhouLog(id: string, fetchFn: typeof fetch = fetch): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(`https://tenhou.net/0/log/?${id}`);
  } catch (e) {
    throw new OpenError(m.errReach(id, (e as Error).message));
  }
  const text = res.ok ? await res.text() : "";
  if (!text.trim().startsWith("<")) throw new OpenError(m.errNoGame(id));
  return text;
}

/** A Mahjong Soul game, from log.jong.pro (docs/design/majsoul-fetch.md). Throws MajsoulFetchError when it has to wait. */
async function openMajsoul(link: MajsoulLink, fetchFn: typeof fetch): Promise<Review> {
  if (!link.id) throw new OpenError(m.errMsAnon);
  let record: Uint8Array;
  try {
    record = await fetchMajsoulRecord(link.id, fetchFn);
  } catch (e) {
    const kind = (e as MajsoulFetchError).kind;
    if (kind === "token") throw new OpenError(m.errMsToken);
    if (kind === "not_found") throw new OpenError(m.errMsNoGame(link.id));
    if (kind === "server") throw new OpenError(m.errMsServer);
    throw e;
  }
  try {
    const { log, accounts } = parseMajsoulRecord(record);
    const review = openText(JSON.stringify(log));
    const seat = link.account === undefined ? -1 : accounts.indexOf(link.account);
    if (seat >= 0) review.pov = seat;
    return review;
  } catch (e) {
    if (e instanceof OpenError) throw e;
    throw new OpenError(e instanceof MajsoulSanma ? m.errMsSanma : m.errReplay((e as Error).message));
  }
}

export interface Opened {
  review: Review;
  /** Round to start on (a Tenhou link's ts=, or the hand a one-hand export showed). */
  round?: number;
  /** Something to tell the user about how it was opened. */
  note?: string;
}

/**
 * Like openText, plus Tenhou game ids and links (tenhou.net/0/?log=…&tw=…&ts=…), which are fetched from Tenhou
 * as the whole game, and one-hand tenhou.net/6 exports that name their Tenhou game, which are swapped for the whole
 * game when Tenhou can be reached. Mahjong Soul links and ids are fetched through log.jong.pro.
 */
export async function openInput(text: string, fetchFn: typeof fetch = fetch): Promise<Opened> {
  const t = text.trim();
  const id = TENHOU_ID.exec(t)?.[1];
  const param = (name: string) => {
    const m = new RegExp(`[?&#]${name}=(\\d+)`).exec(t);
    return m ? Number(m[1]) : undefined;
  };
  if (id && !/json=/.test(t) && !t.startsWith("{") && !t.startsWith("<")) {
    const review = openText(await fetchTenhouLog(id, fetchFn));
    review.title = `Tenhou ${id}`;
    const tw = param("tw");
    if (tw !== undefined && tw < parseLog(review.log).players) review.pov = tw;
    return { review, round: param("ts") };
  }
  const majsoul = /json=/.test(t) || /^[{<]/.test(t) ? undefined : parseMajsoulLink(t);
  if (majsoul) return { review: await openMajsoul(majsoul, fetchFn) };
  const review = openText(t);
  const raw = review.log as Tenhou6;
  const ref = !("mjlog" in review.log) && !isKaiLog(review.log) ? TENHOU_ID.exec(raw.ref ?? "")?.[1] : undefined;
  if (review.annotations.length === 0 && ref && raw.log.length === 1) {
    try {
      const full = openText(await fetchTenhouLog(ref, fetchFn));
      full.title = review.title || `Tenhou ${ref}`;
      full.pov = review.pov;
      const [rd, honba] = (raw.log[0]![0] as number[]) ?? [];
      const round = parseLog(full.log).rounds.findIndex((r) => r.round === rd && r.honba === honba);
      return { review: full, round: round >= 0 ? round : undefined, note: m.wholeGame };
    } catch {
      return { review, note: m.oneHandOnly };
    }
  }
  const ts = param("ts");
  return { review, round: ts !== undefined && ts < parseLog(review.log).rounds.length ? ts : undefined };
}

/** The name exports give the player who saved the log. */
const ME = "私";

/**
 * Read whatever the user dropped or pasted. Returns a review (a new, empty one for a bare log) whose log parses.
 */
export function openText(text: string): Review {
  const t = text.trim();
  if (!t) throw new OpenError(m.errEmpty);
  let review: Review;
  let isNew = true;
  if (t.startsWith("<")) {
    review = newReview({ mjlog: t });
  } else {
    // Several hands, one per line (each a viewer link or a JSON log, as one-hand exports come): one game.
    const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const bundle = lines.length > 1 && lines.every((l) => /json=/.test(l) || (l.startsWith("{") && l.endsWith("}")));
    const { json, pov } = bundle ? joinHands(lines.map(readJson)) : readJson(t);
    if (isReview(json)) {
      review = json;
      isNew = false;
    }
    else if (isKaiLog(json)) review = newReview(json, pov);
    else if (json && typeof json === "object" && Array.isArray((json as Tenhou6).log)) review = newReview(json as Tenhou6, pov);
    else throw new OpenError(m.errNotT6);
  }
  try {
    const log = parseLog(review.log);
    // A bare log opens on "私" ("me": the exporting player in Tenhou and Mahjong Soul exports) when it has one.
    // A review keeps the seat its reviewer chose.
    const me = log.names.indexOf(ME);
    if (isNew && me >= 0) review.pov = me;
    if (review.pov >= log.players) review.pov = 0;
  } catch (e) {
    throw new OpenError(m.errReplay((e as Error).message));
  }
  return review;
}

/** One JSON log, bare or in a Tenhou viewer URL (https://tenhou.net/6/#json={...}&tw=2, often percent-encoded). */
function readJson(t: string): { json: unknown; pov: number } {
  const url = /json=([^&\n]+)/.exec(t);
  let json: unknown;
  try {
    json = JSON.parse(url ? decodeURIComponent(url[1]!) : t.slice(Math.max(0, t.indexOf("{"))));
  } catch {
    throw new OpenError(m.errNotLog);
  }
  const tw = /[?&#]tw=(\d)/.exec(t);
  return { json, pov: tw ? Number(tw[1]) : 0 };
}

/**
 * Hands pasted one per line become one game: the first hand's header (title, names, rules) and every hand's rounds,
 * in round order, a hand given twice kept once. Hands from another game (other players or rules) are refused.
 */
function joinHands(hands: { json: unknown; pov: number }[]): { json: Tenhou6; pov: number } {
  const logs = hands.map(({ json }) => {
    if (!json || typeof json !== "object" || !Array.isArray((json as Tenhou6).log)) throw new OpenError(m.errNotT6);
    return json as Tenhou6;
  });
  const first = logs[0]!;
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  logs.forEach((l, i) => {
    if (!same(l.name, first.name) || !same(l.rule, first.rule)) throw new OpenError(m.errOtherGame(i + 1));
  });
  const seen = new Set<string>();
  const rounds = logs.flatMap((l) => l.log).filter((r) => {
    const k = JSON.stringify(r);
    return !seen.has(k) && (seen.add(k), true);
  });
  const key = (r: unknown[]) => r[0] as number[];
  rounds.sort((a, b) => key(a)[0]! - key(b)[0]! || key(a)[1]! - key(b)[1]!);
  return { json: { ...first, log: rounds }, pov: hands[0]!.pov };
}

const DROPPED_WIDGETS = new Set<string>(["blocks", "danger"]);

function isReview(x: unknown): x is Review {
  if (!x || typeof x !== "object" || (x as Review).format !== "kai-review") return false;
  const r = x as Review;
  if (r.version !== 1) throw new OpenError(m.errVersion(r.version));
  r.annotations ??= [];
  // The six-block (D-028) and danger (D-033) widgets were dropped: older reviews carrying one just lose it.
  for (const a of r.annotations) a.widgets = (a.widgets ?? []).filter((w) => !DROPPED_WIDGETS.has(w.kind));
  r.title ??= "";
  r.reviewer ??= "";
  r.pov ??= 0;
  r.handsOpen ??= false;
  r.players = cleanPlayers(r.players);
  if (!r.players) delete r.players;
  return true;
}

/** The step of the first note in game order (notes are listed in the order they were written), if any is in the log. */
export function firstNoteStep(r: Review): string | undefined {
  const noted = new Set(r.annotations.map((a) => a.step));
  return noted.size ? buildSteps(parseLog(r.log)).find((s) => noted.has(s.id))?.id : undefined;
}

export function serialize(r: Review): string {
  return JSON.stringify(r, null, 1);
}

export function newId(r: Review): string {
  const used = new Set(r.annotations.map((a) => a.id));
  for (let i = r.annotations.length + 1; ; i++) if (!used.has(`a${i}`)) return `a${i}`;
}

// ---- share links: the whole review, deflated and base64url-encoded, in the URL hash ----

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const toB64url = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function encodeShare(r: Review): Promise<string> {
  return toB64url(await pipe(new TextEncoder().encode(JSON.stringify(r)), new CompressionStream("deflate-raw")));
}

export async function decodeShare(s: string): Promise<Review> {
  const text = new TextDecoder().decode(await pipe(fromB64url(s), new DecompressionStream("deflate-raw")));
  return openText(text);
}

/**
 * Hash parameters: "#s=E2-0.37b&r=<review>" (a share link), "#l=<code>" (a short link, D-024), or a log inlined as in Tenhou's viewer,
 * "#json=<tenhou.net/6 JSON, percent-encoded>&tw=<seat>&ts=<hand>", or a Tenhou game, "#log=<game id>&tw=…&ts=…".
 * An inlined log comes back as `open`: text for openInput.
 */
export function parseHash(hash: string): { step?: string; review?: string; open?: string; short?: string; camera?: number } {
  const raw = hash.replace(/^#/, "");
  if (/(^|&)(json|log)=/.test(raw)) return { open: "#" + raw };
  const p = new URLSearchParams(raw);
  const tw = p.get("tw");
  return {
    step: p.get("s") ?? undefined,
    review: p.get("r") ?? undefined,
    short: p.get("l") ?? undefined,
    camera: tw !== null && /^[0-3]$/.test(tw) ? Number(tw) : undefined,
  };
}

/**
 * A short link's code (`l=`) stands in for the review it stores, so the address bar stays short. `tw` is the camera
 * seat when it isn't the reviewed player's (reviewer.md, "Camera"), as in Tenhou's links.
 */
export function makeHash(step: string | undefined, review?: string, short?: string, camera?: number): string {
  const parts: string[] = [];
  if (step) parts.push(`s=${step}`);
  if (short) parts.push(`l=${short}`);
  else if (review) parts.push(`r=${review}`);
  if (camera !== undefined) parts.push(`tw=${camera}`);
  return parts.length ? "#" + parts.join("&") : "";
}
