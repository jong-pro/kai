/**
 * The review file (reviewer.md, "Files and sharing"): one JSON document holding the log and the annotations.
 * Opening accepts a review, a tenhou.net/6 JSON log (or a Tenhou viewer URL carrying one), or Tenhou mjlog XML.
 */
import { parseMjlog, parseTenhou6, type GameLog, type Tenhou6 } from "@kai/engine";

export type NoteKind = "small" | "medium" | "large" | "good";
export const NOTE_KINDS: NoteKind[] = ["small", "medium", "large", "good"];
export const SIZE_RANK: Record<NoteKind, number> = { small: 1, medium: 2, large: 3, good: 0 };

export type PreferredAction = "call" | "skip call" | "riichi" | "dama";
export const PREFERRED_ACTIONS: PreferredAction[] = ["call", "skip call", "riichi", "dama"];

export type Widget =
  | { kind: "efficiency" }
  | { kind: "danger"; against?: number[] }
  | { kind: "blocks" }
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

/** The log as given: tenhou.net/6 JSON, or mjlog XML text. */
export type RawLog = Tenhou6 | { mjlog: string };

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
}

export function parseLog(raw: RawLog): GameLog {
  if ("mjlog" in raw) return parseMjlog(raw.mjlog);
  return parseTenhou6(raw);
}

const today = () => new Date().toISOString().slice(0, 10);

export function newReview(log: RawLog, pov = 0): Review {
  const t6 = log as Tenhou6 & { title?: string[] };
  const title = "mjlog" in log ? "Tenhou game" : t6.title?.filter(Boolean).join(" ") || t6.ref || "Game";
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
    throw new OpenError(`Couldn't reach Tenhou to fetch ${id}: ${(e as Error).message}`);
  }
  const text = res.ok ? await res.text() : "";
  if (!text.trim().startsWith("<")) throw new OpenError(`Tenhou has no game ${id} (or didn't return it).`);
  return text;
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
 * game when Tenhou can be reached.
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
  const review = openText(t);
  const raw = review.log as Tenhou6;
  const ref = !("mjlog" in review.log) ? TENHOU_ID.exec(raw.ref ?? "")?.[1] : undefined;
  if (review.annotations.length === 0 && ref && raw.log.length === 1) {
    try {
      const full = openText(await fetchTenhouLog(ref, fetchFn));
      full.title = review.title || `Tenhou ${ref}`;
      full.pov = review.pov;
      const [rd, honba] = (raw.log[0]![0] as number[]) ?? [];
      const round = parseLog(full.log).rounds.findIndex((r) => r.round === rd && r.honba === honba);
      return { review: full, round: round >= 0 ? round : undefined, note: "That export held one hand; loaded the whole game from Tenhou." };
    } catch {
      return { review, note: "That export holds only one hand, and the whole game couldn't be fetched from Tenhou." };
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
  if (!t) throw new OpenError("Nothing to open.");
  let review: Review;
  let isNew = true;
  if (t.startsWith("<")) {
    review = newReview({ mjlog: t });
  } else {
    let json: unknown;
    let pov = 0;
    const jsonStart = t.indexOf("{");
    // A Tenhou viewer URL: https://tenhou.net/6/#json={...}&tw=2 (often percent-encoded).
    const url = /json=([^&]+)/.exec(t);
    try {
      json = JSON.parse(url ? decodeURIComponent(url[1]!) : t.slice(Math.max(0, jsonStart)));
    } catch {
      throw new OpenError("This isn't JSON, a Tenhou viewer link, or Tenhou mjlog XML.");
    }
    const tw = /[?&#]tw=(\d)/.exec(t);
    if (tw) pov = Number(tw[1]);
    if (isReview(json)) {
      review = json;
      isNew = false;
    }
    else if (json && typeof json === "object" && Array.isArray((json as Tenhou6).log)) review = newReview(json as Tenhou6, pov);
    else throw new OpenError("JSON found, but it is neither a Kai review nor a tenhou.net/6 log (no \"log\" array).");
  }
  try {
    const log = parseLog(review.log);
    // A bare log opens on "私" ("me": the exporting player in Tenhou and Mahjong Soul exports) when it has one.
    // A review keeps the seat its reviewer chose.
    const me = log.names.indexOf(ME);
    if (isNew && me >= 0) review.pov = me;
    if (review.pov >= log.players) review.pov = 0;
  } catch (e) {
    throw new OpenError(`The log didn't replay: ${(e as Error).message}`);
  }
  return review;
}

function isReview(x: unknown): x is Review {
  if (!x || typeof x !== "object" || (x as Review).format !== "kai-review") return false;
  const r = x as Review;
  if (r.version !== 1) throw new OpenError(`Review file version ${r.version} is newer than this viewer understands.`);
  r.annotations ??= [];
  for (const a of r.annotations) a.widgets ??= [];
  r.title ??= "";
  r.reviewer ??= "";
  r.pov ??= 0;
  r.handsOpen ??= false;
  return true;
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
 * Hash parameters: "#s=E2-0.37b&r=<review>" (a share link), or a log inlined as in Tenhou's viewer,
 * "#json=<tenhou.net/6 JSON, percent-encoded>&tw=<seat>&ts=<hand>", or a Tenhou game, "#log=<game id>&tw=…&ts=…".
 * An inlined log comes back as `open`: text for openInput.
 */
export function parseHash(hash: string): { step?: string; review?: string; open?: string } {
  const raw = hash.replace(/^#/, "");
  if (/(^|&)(json|log)=/.test(raw)) return { open: "#" + raw };
  const p = new URLSearchParams(raw);
  return { step: p.get("s") ?? undefined, review: p.get("r") ?? undefined };
}

export function makeHash(step: string | undefined, review?: string): string {
  const parts: string[] = [];
  if (step) parts.push(`s=${step}`);
  if (review) parts.push(`r=${review}`);
  return parts.length ? "#" + parts.join("&") : "";
}
