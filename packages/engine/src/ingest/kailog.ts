/**
 * Kai's own log format, `kai-log` (docs/design/native-log.md; reference for generators: docs/kai-log.md, schema:
 * docs/schema/kai-log.schema.json) ↔ GameLog. A kai-log can hold what tenhou.net/6 can't: irregular play (shouhai,
 * taahai, out-of-turn moves), the table's rulings (dead hand, penalties), and tiles nobody saw (`?`).
 *
 * Reading replays every event with the engine's own `apply`, so a log that reads is one the viewer can step through.
 * It rejects only records that can't be true (a tile not in the hand, a fifth copy); wrong hand sizes and turn order
 * are accepted and shown by the viewer.
 */
import { honbaPoints, type Event, type GameLog, type Round, type RoundWind } from "../log.ts";
import { apply, initialState, parseRoundName, roundName, type TableState } from "../replay.ts";
import { FLOWERS, fromKind, isFlower, isRed, kind, NORTH, num, POCCHI, suit, UNKNOWN, type Tile } from "../tiles.ts";

// ---- the file ----

export interface KaiLog {
  format: "kai-log";
  version: 1;
  title?: string;
  players: 3 | 4;
  names?: string[];
  rules?: { aka?: [number, number, number]; length?: "east" | "south"; start?: number; name?: string; nukidora?: "north" | "flower"; yakuhai?: Partial<Record<RoundWind, string[]>>; honba?: { ron: number; tsumo: number } };
  source?: { platform?: "otb" | "tenhou" | "majsoul" | "other"; id?: string; date?: string };
  rounds: KaiRound[];
  final?: number[];
  /** The step a viewer opens on: round index into `rounds`, event index into that round's `events`. */
  start?: { round: number; event: number };
}

export interface KaiRound {
  round: string;
  honba?: number;
  sticks?: number;
  scores?: number[];
  dora?: string;
  haipai: string[];
  events: KaiEvent[];
}

export type KaiEvent = string | KaiObject;

/** Every event can be written as an object; tokens are shorthand for the common ones. Tiles are mpsz strings. */
export type KaiObject =
  | { t: "draw"; seat: number; tile: string; rinshan?: boolean }
  | { t: "discard"; seat: number; tile: string; tsumogiri?: boolean | null; riichi?: boolean; open?: string }
  | { t: "riichi"; seat: number; tile: string; tsumogiri?: boolean | null; open?: string }
  | { t: "call"; seat: number; kind: "chi" | "pon" | "daiminkan"; called: string; from: number; own: string }
  | { t: "ankan"; seat: number; tiles: string }
  | { t: "kakan"; seat: number; tile: string }
  | { t: "kita"; seat: number; tile?: string }
  | { t: "dora"; indicator: string }
  | {
      t: "agari";
      seat: number;
      from: number;
      tile?: string;
      deltas: number[];
      han?: number;
      fu?: number;
      points?: number;
      yaku?: { id: string; han: number }[];
      ura?: string;
    }
  | { t: "ryuukyoku"; reason?: string; deltas: number[]; tenpai?: number[] }
  | { t: "show"; seat: number; tiles: string }
  | { t: "deadHand"; seat: number; why: string }
  | { t: "penalty"; deltas: number[]; why: string; ends?: boolean; seat?: number; text?: string };

/** One token: seat digit, action, tiles (docs/kai-log.md, "Tokens"). The schema's pattern is the same. */
export const KAI_TOKEN = /^([0-3])([-+^cpkaKf])(.*)$/;

// ---- mpsz ----

const TILE_RE = /\?|([0-9]+)([mpszf])/g;

/** "1129m345p?" → tiles, in the order written; `?` is UNKNOWN. Throws on anything else. */
export function parseMpsz(text: string): Tile[] {
  const s = text.replace(/\s+/g, "");
  const out: Tile[] = [];
  let at = 0;
  for (const m of s.matchAll(TILE_RE)) {
    if (m.index !== at) throw new Error(`"${text}" isn't mpsz`);
    at = m.index + m[0].length;
    if (m[0] === "?") {
      out.push(UNKNOWN);
      continue;
    }
    const suitCh = m[2]!;
    for (const d of m[1]!) {
      const n = Number(d);
      if (suitCh === "z") {
        if (n > 7) throw new Error(`"${d}z" isn't a tile (honors are 1z–7z, the shiro pocchi 0z)`);
        out.push(n === 0 ? POCCHI : 40 + n);
      } else if (suitCh === "f") {
        if (n < 1 || n > 4) throw new Error(`"${d}f" isn't a tile (flowers are 1f–4f)`);
        out.push(60 + n);
      } else out.push(n === 0 ? { m: 51, p: 52, s: 53 }[suitCh as "m" | "p" | "s"] : ("mps".indexOf(suitCh) + 1) * 10 + n);
    }
  }
  if (at !== s.length) throw new Error(`"${text}" isn't mpsz`);
  return out;
}

function parseOne(text: string): Tile {
  const t = parseMpsz(text);
  if (t.length !== 1) throw new Error(`"${text}" should be one tile`);
  return t[0]!;
}

/** Tiles → mpsz, in the order given (runs of one suit share its letter): [13, 14, 52] → "34m0p". */
export function toMpsz(tiles: Tile[]): string {
  let out = "";
  let run = "";
  let runSuit = "";
  const flush = () => {
    if (run) out += run + runSuit;
    run = "";
  };
  for (const t of tiles) {
    if (t === UNKNOWN) {
      flush();
      out += "?";
      continue;
    }
    const s = isFlower(t) ? "f" : t === POCCHI || (t > 40 && t < 50) ? "z" : "mps"[suit(t)]!;
    if (s !== runSuit) flush();
    runSuit = s;
    run += isRed(t) || t === POCCHI ? "0" : String(num(t));
  }
  flush();
  return out;
}

// ---- reading ----

export function isKaiLog(x: unknown): x is KaiLog {
  return !!x && typeof x === "object" && (x as KaiLog).format === "kai-log";
}

/** A kai-log (parsed JSON) → GameLog. Throws an Error naming the round, the event and the problem. */
export function parseKaiLog(json: KaiLog): GameLog {
  if (json?.format !== "kai-log") throw new Error(`not a kai-log (format is ${JSON.stringify(json?.format)})`);
  if (json.version !== 1) throw new Error(`kai-log version ${json.version} isn't supported (this Kai reads version 1)`);
  const n = json.players;
  if (n !== 3 && n !== 4) throw new Error(`players must be 3 or 4`);
  if (!Array.isArray(json.rounds)) throw new Error(`rounds must be a list`);
  const aka = json.rules?.aka ?? [1, 1, 1];
  if (!Array.isArray(aka) || aka.length !== 3 || aka.some((x) => !(Number.isInteger(x) && x >= 0 && x <= 4))) {
    throw new Error(`rules.aka must be three counts, m p s`);
  }
  const honba = json.rules?.honba;
  if (honba !== undefined) {
    const ok = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
    if (typeof honba !== "object" || honba === null || !ok(honba.ron) || !ok(honba.tsumo)) {
      throw new Error(`rules.honba must be { ron, tsumo }: points per counter from the discarder, and from each payer`);
    }
  }
  const nuki = json.rules?.nukidora;
  if (nuki !== undefined && nuki !== "north" && nuki !== "flower") throw new Error(`rules.nukidora must be "north" or "flower"`);
  const yakuhai = json.rules?.yakuhai === undefined ? undefined : readYakuhai(json.rules.yakuhai);
  const log: GameLog = {
    source: { platform: json.source?.platform ?? "otb", id: json.source?.id ?? "", ...(json.source?.date ? { date: json.source.date } : {}) },
    players: n,
    names: (json.names ?? []).slice(0, n).map(String),
    aka: aka.some((x) => x > 0),
    akaCounts: [aka[0]!, aka[1]!, aka[2]!],
    length: json.rules?.length,
    rounds: [],
    ...(json.title ? { title: json.title } : {}),
    ...(json.rules?.name ? { ruleName: json.rules.name } : {}),
    ...(nuki === "flower" ? { nukidora: nuki } : {}),
    ...(yakuhai ? { yakuhai } : {}),
    ...(honba ? { honba: { ron: honba.ron, tsumo: honba.tsumo } } : {}),
    ...(json.final ? { finalScores: [...json.final] } : {}),
  };
  const maps: number[][] = [];
  json.rounds.forEach((r, ri) => {
    const { round, map } = readRound(log, r, ri);
    log.rounds.push(round);
    maps.push(map);
  });
  if (json.start) {
    const { round, event } = json.start;
    const map = maps[round];
    if (!map || !Number.isInteger(event) || event < 0 || event > map.length) throw new Error(`start: no round ${round} event ${event}`);
    log.start = { round, event: event === map.length ? log.rounds[round]!.events.length : map[event]! };
  }
  return log;
}

function readRound(log: GameLog, r: KaiRound, ri: number): { round: Round; map: number[] } {
  const n = log.players;
  const at = (what: string) => `round ${ri} (${r?.round})${what ? ", " + what : ""}`;
  let roundNo: number;
  try {
    roundNo = parseRoundName(String(r.round));
  } catch {
    throw new Error(`${at("")}: round must be a round name like "E1" or "S3"`);
  }
  if (roundNo % 4 >= n) throw new Error(`${at("")}: there is no ${r.round} with ${n} players`);
  const seatList = (x: unknown, what: string): number[] => {
    if (!Array.isArray(x) || x.length !== n || x.some((v) => typeof v !== "number")) throw new Error(`${at("")}: ${what} must list ${n} numbers`);
    return x as number[];
  };
  if (!Array.isArray(r.haipai) || r.haipai.length !== n) throw new Error(`${at("")}: haipai must hold one hand per seat (${n})`);
  const haipai = r.haipai.map((h, seat) => {
    try {
      return parseMpsz(String(h));
    } catch (e) {
      throw new Error(`${at(`haipai seat ${seat}`)}: ${(e as Error).message}`);
    }
  });
  const round: Round = {
    round: roundNo,
    honba: r.honba ?? 0,
    sticks: r.sticks ?? 0,
    dealer: roundNo % 4,
    scores: r.scores === undefined ? new Array<number>(n).fill(NaN) : [...seatList(r.scores, "scores")],
    doraIndicators: r.dora === undefined ? [] : [parseOne(r.dora)],
    haipai,
    events: [],
  };
  if (!Array.isArray(r.events)) throw new Error(`${at("")}: events must be a list`);
  // Replay as we read: tokens need the table (the last discard, the drawn tile), and every event is checked.
  const sub: GameLog = { ...log, rounds: [round] };
  const s = initialState(sub, 0);
  checkCopies(log, s, at("the deal"));
  const ev = round.events;
  const map: number[] = [];
  let riichiPending: number | undefined;
  const wins: { e: Extract<Event, { type: "agari" }>; sticks: number; where: string }[] = [];
  const push = (e: Event, where: string) => {
    try {
      if (e.type === "kita" && log.nukidora === "flower" && !isFlower(e.tile)) throw new Error(`with rules.nukidora "flower", only a flower (1f–4f) can be set aside`);
      apply(s, e);
    } catch (err) {
      throw new Error(`${where}: ${(err as Error).message}`);
    }
    ev.push(e);
  };
  r.events.forEach((raw, i) => {
    const where = at(`event ${i} ${JSON.stringify(raw)}`);
    let e: Event;
    try {
      e = typeof raw === "string" ? readToken(raw, s, ev, n) : readObject(raw, s, ev, n);
    } catch (err) {
      throw new Error(`${where}: ${(err as Error).message}`);
    }
    // A riichi stands, and its stick goes in, unless the declaring tile is won on (Tenhou's order: after the
    // discard and any dora flips it brings).
    if (riichiPending !== undefined && e.type !== "dora") {
      const ronOnIt = e.type === "agari" && e.from === riichiPending && e.seat !== riichiPending;
      if (!ronOnIt) push({ type: "riichiAccepted", seat: riichiPending }, where);
      riichiPending = undefined;
    }
    map.push(ev.length);
    if (e.type === "agari") wins.push({ e, sticks: s.sticks, where });
    push(e, where);
    if (e.type === "discard" && e.riichi) riichiPending = e.seat;
    checkCopies(log, s, where, e.type === "agari" ? e.uraIndicators : undefined);
  });
  if (riichiPending !== undefined) push({ type: "riichiAccepted", seat: riichiPending }, at("end"));
  // A lone win that gives its value must add up: the winner gets the value, the honba and the sticks. (With two or
  // three rons, who takes the honba and sticks is the table's rule, so those aren't checked.)
  if (wins.length === 1 && wins[0]!.e.points !== undefined) {
    const { e, sticks, where } = wins[0]!;
    const hp = honbaPoints(log);
    const bonus = round.honba * (e.from === e.seat ? hp.tsumo * (n - 1) : hp.ron);
    const want = e.points! + bonus + sticks * 1000;
    if (e.deltas[e.seat] !== want) {
      throw new Error(
        `${where}: the winner's delta is ${e.deltas[e.seat]}, but points ${e.points} + honba ${bonus} + sticks ${sticks * 1000} = ${want}` +
          (log.honba ? "" : " (honba at the default; set rules.honba if the table pays otherwise)"),
      );
    }
  }
  // Each GameLog event's place in the file; an inserted stick takes the place of the event it came before.
  round.fileIndex = ev.map((_, gi) => {
    const f = map.findIndex((m) => m >= gi);
    return f < 0 ? r.events.length : f;
  });
  return { round, map };
}

const seatOk = (x: unknown, n: number): number => {
  if (!Number.isInteger(x) || (x as number) < 0 || (x as number) >= n) throw new Error(`seat ${JSON.stringify(x)} doesn't exist (0–${n - 1})`);
  return x as number;
};

/** The last discard, if nobody has taken it yet. */
function lastDiscard(s: TableState, ev: Event[]): { seat: number; tile: Tile } | undefined {
  for (let i = ev.length - 1; i >= 0; i--) {
    const e = ev[i]!;
    if (e.type === "call" || e.type === "draw" || e.type === "kan" || e.type === "kita") return undefined;
    if (e.type === "discard") {
      const p = s.ponds[e.seat]!.at(-1);
      return p && !p.called ? { seat: e.seat, tile: e.tile } : undefined;
    }
  }
  return undefined;
}

/** Plain discard: from the hand, unless the seat's drawn tile wasn't seen (then not known). */
function defaultTsumogiri(s: TableState, seat: number): boolean | null {
  return s.drawn?.seat === seat && s.drawn.tile === UNKNOWN ? null : false;
}

function readToken(tok: string, s: TableState, ev: Event[], n: number): Event {
  const m = KAI_TOKEN.exec(tok);
  if (!m) throw new Error(`not a token (seat 0–3, then one of + ^ - c p k a K f)`);
  const seat = seatOk(Number(m[1]), n);
  const op = m[2]!;
  const rest = m[3]!;
  switch (op) {
    case "+":
    case "^":
      return draw(s, seat, parseOne(rest), op === "^" || s.pendingRinshan === seat);
    case "-": {
      const d = /^(\?|[0-9][mpszf])([*.]?)(R?)$/.exec(rest);
      if (!d) throw new Error(`a discard is a tile, then * (tsumogiri) or . (from the hand), then R (riichi)`);
      const tsumogiri = d[2] === "*" ? true : d[2] === "." ? false : defaultTsumogiri(s, seat);
      return { type: "discard", seat, tile: parseOne(d[1]!), tsumogiri, riichi: d[3] === "R" };
    }
    case "c":
    case "p":
    case "k": {
      const own = parseMpsz(rest);
      const need = op === "k" ? 3 : 2;
      if (own.length !== need) throw new Error(`a ${op === "c" ? "chii" : op === "p" ? "pon" : "daiminkan"} names ${need} tiles from the hand`);
      const last = lastDiscard(s, ev);
      if (!last) throw new Error(`no discard to call (write a call object to name the tile and its giver)`);
      if (last.seat === seat) throw new Error(`seat ${seat} can't call its own discard`);
      return { type: "call", seat, kind: op === "c" ? "chi" : op === "p" ? "pon" : "daiminkan", called: last.tile, own, from: last.seat };
    }
    case "a": {
      const tiles = parseMpsz(rest);
      if (tiles.length !== 4) throw new Error(`an ankan names 4 tiles`);
      return { type: "kan", seat, kind: "ankan", tiles };
    }
    case "K":
      return kakan(s, seat, parseOne(rest));
    case "f":
      return { type: "kita", seat, tile: rest ? parseOne(rest) : nukiTile(s, seat) };
  }
  throw new Error(`unknown action ${op}`);
}

/** `rules.yakuhai`: per round wind, the tiles that are yakuhai for everyone (D-041). */
function readYakuhai(x: unknown): NonNullable<GameLog["yakuhai"]> {
  if (typeof x !== "object" || x === null || Array.isArray(x)) throw new Error(`rules.yakuhai must be tiles per round wind, like { "E": ["1z", "3z"] }`);
  const out: NonNullable<GameLog["yakuhai"]> = {};
  for (const [w, list] of Object.entries(x)) {
    const at = `rules.yakuhai.${w}`;
    if (!/^[ESWN]$/.test(w)) throw new Error(`${at}: rounds are E, S, W and N`);
    if (!Array.isArray(list)) throw new Error(`${at} must be a list of tiles`);
    const tiles = list.map((t) => parseOne(String(t)));
    for (const [i, t] of tiles.entries()) {
      if (t === UNKNOWN || isRed(t) || isFlower(t)) throw new Error(`${at}: "${list[i]}" can't be a yakuhai`);
      if (kind(t) >= 31) throw new Error(`${at}: dragons are always yakuhai, so leave "${list[i]}" out`);
      if (tiles.indexOf(t) !== i) throw new Error(`${at} lists "${list[i]}" twice`);
    }
    out[w as RoundWind] = tiles;
  }
  return out;
}

/** The nukidora a seat sets aside when the file doesn't name it: a North, or the flower it holds. */
function nukiTile(s: TableState, seat: number): Tile {
  return s.nuki === "flower" ? (s.hands[seat]!.find(isFlower) ?? FLOWERS[0]!) : NORTH;
}

function draw(s: TableState, seat: number, tile: Tile, deadWall: boolean): Event {
  // Written only when it differs from what the table implies (a draw right after the seat's kan or kita).
  const implied = s.pendingRinshan === seat;
  return deadWall === implied ? { type: "draw", seat, tile } : { type: "draw", seat, tile, rinshan: deadWall };
}

function kakan(s: TableState, seat: number, added: Tile): Event {
  const pon = s.melds[seat]!.find((x) => x.kind === "pon" && kind(x.tiles[0]!) === kind(added));
  if (!pon) throw new Error(`seat ${seat} has no pon to add this tile to`);
  return { type: "kan", seat, kind: "kakan", tiles: [...pon.tiles, added], added };
}

function readObject(o: KaiObject, s: TableState, ev: Event[], n: number): Event {
  if (!o || typeof o !== "object") throw new Error(`an event is a token string or an object`);
  const deltas = (x: unknown): number[] => {
    if (!Array.isArray(x) || x.length !== n || x.some((v) => typeof v !== "number")) throw new Error(`deltas must list ${n} numbers`);
    return [...(x as number[])];
  };
  switch (o.t) {
    case "draw":
      return draw(s, seatOk(o.seat, n), parseOne(o.tile), o.rinshan ?? s.pendingRinshan === o.seat);
    case "discard":
    case "riichi": {
      const seat = seatOk(o.seat, n);
      const tile = parseOne(o.tile);
      const tsumogiri = o.tsumogiri === undefined ? defaultTsumogiri(s, seat) : o.tsumogiri;
      const riichi = o.t === "riichi" || Boolean(o.riichi);
      if (o.open !== undefined) {
        if (!riichi) throw new Error(`open tiles go with a riichi`);
        const shown = parseMpsz(o.open);
        // Open riichi (D-025): the shown tiles must be in the hand once the declaring tile is out.
        const probe = [...s.hands[seat]!];
        const take = (t: Tile, what: string) => {
          const i = probe.indexOf(t) >= 0 ? probe.indexOf(t) : probe.findIndex((x) => kind(x) === kind(t));
          const j = i >= 0 ? i : probe.indexOf(UNKNOWN);
          if (j < 0) throw new Error(`${what} isn't in the hand`);
          probe.splice(j, 1);
        };
        take(tile, `the riichi tile ${toMpsz([tile])}`);
        for (const t of shown) take(t, `open tile ${toMpsz([t])}`);
        return { type: "discard", seat, tile, tsumogiri, riichi, open: shown };
      }
      return { type: "discard", seat, tile, tsumogiri, riichi };
    }
    case "call": {
      const seat = seatOk(o.seat, n);
      if (!["chi", "pon", "daiminkan"].includes(o.kind)) throw new Error(`call kind is chi, pon or daiminkan`);
      const own = parseMpsz(o.own);
      if (own.length !== (o.kind === "daiminkan" ? 3 : 2)) throw new Error(`a ${o.kind} names ${o.kind === "daiminkan" ? 3 : 2} tiles from the hand`);
      return { type: "call", seat, kind: o.kind, called: parseOne(o.called), own, from: seatOk(o.from, n) };
    }
    case "ankan": {
      const tiles = parseMpsz(o.tiles);
      if (tiles.length !== 4) throw new Error(`an ankan names 4 tiles`);
      return { type: "kan", seat: seatOk(o.seat, n), kind: "ankan", tiles };
    }
    case "kakan":
      return kakan(s, seatOk(o.seat, n), parseOne(o.tile));
    case "kita":
      return { type: "kita", seat: seatOk(o.seat, n), tile: o.tile ? parseOne(o.tile) : nukiTile(s, o.seat) };
    case "dora":
      return { type: "dora", indicator: parseOne(o.indicator) };
    case "agari": {
      const e: Event = { type: "agari", seat: seatOk(o.seat, n), from: seatOk(o.from, n), deltas: deltas(o.deltas) };
      if (o.tile !== undefined) e.winTile = parseOne(o.tile);
      if (o.han !== undefined) e.han = o.han;
      if (o.fu !== undefined) e.fu = o.fu;
      if (o.points !== undefined) e.points = o.points;
      if (o.yaku !== undefined) {
        if (!Array.isArray(o.yaku) || o.yaku.some((y) => typeof y?.id !== "string" || typeof y?.han !== "number")) {
          throw new Error(`yaku must be a list of { id, han }`);
        }
        e.yaku = o.yaku.map((y) => ({ id: y.id, han: y.han }));
      }
      if (o.ura !== undefined) e.uraIndicators = parseMpsz(o.ura);
      return e;
    }
    case "ryuukyoku": {
      const e: Event = { type: "ryuukyoku", reason: o.reason ?? "exhaustive", deltas: deltas(o.deltas) };
      if (o.tenpai !== undefined) e.tenpai = o.tenpai.map((x) => seatOk(x, n));
      return e;
    }
    case "show":
      return { type: "show", seat: seatOk(o.seat, n), tiles: parseMpsz(o.tiles) };
    case "deadHand":
      return { type: "deadHand", seat: seatOk(o.seat, n), why: String(o.why ?? "") };
    case "penalty": {
      const e: Event = { type: "penalty", deltas: deltas(o.deltas), why: String(o.why ?? ""), ends: Boolean(o.ends) };
      if (o.seat !== undefined) e.seat = seatOk(o.seat, n);
      if (o.text !== undefined && String(o.text)) e.text = String(o.text);
      return e;
    }
  }
  throw new Error(`unknown event type ${JSON.stringify((o as { t?: unknown }).t)}`);
}

/** At most 4 known copies of a tile on the table (hands, ponds, melds, indicators), and no more red fives than the
 * rules allow. */
function checkCopies(log: GameLog, s: TableState, where: string, ura?: Tile[]): void {
  const c = new Array<number>(35).fill(0); // the 34 kinds, and flowers
  const red = [0, 0, 0];
  let pocchi = 0;
  const add = (t: Tile) => {
    if (t === UNKNOWN) return;
    c[kind(t)]!++;
    if (isRed(t)) red[suit(t)]!++;
    if (t === POCCHI) pocchi++;
  };
  s.hands.forEach((h) => h.forEach(add));
  for (const p of s.ponds) for (const d of p) if (!d.called) add(d.tile);
  for (const ms of s.melds) for (const m of ms) m.tiles.forEach(add);
  s.doraIndicators.forEach(add);
  ura?.forEach(add);
  if (c[34] && log.nukidora !== "flower") throw new Error(`${where}: flowers (1f–4f) need rules.nukidora "flower"`);
  const k = c.findIndex((x) => x > 4);
  if (k >= 0) throw new Error(`${where}: more than 4 ${k === 34 ? "flowers" : `copies of ${toMpsz([fromKind(k)])}`} on the table`);
  if (pocchi > 1) throw new Error(`${where}: more than one shiro pocchi (0z) on the table`);
  const akaCounts = log.akaCounts ?? [1, 1, 1];
  const r = red.findIndex((x, i) => x > akaCounts[i]!);
  if (r >= 0) throw new Error(`${where}: more red 5${"mps"[r]} than rules.aka allows (${akaCounts[r]})`);
}

// ---- writing ----

/** GameLog → kai-log, with tokens wherever they say the same thing as the event. */
export function toKaiLog(log: GameLog): KaiLog {
  const out: KaiLog = {
    format: "kai-log",
    version: 1,
    ...(log.title ? { title: log.title } : {}),
    players: log.players,
    names: [...log.names],
    rules: {
      aka: log.akaCounts ?? (log.aka ? [1, 1, 1] : [0, 0, 0]),
      ...(log.length ? { length: log.length } : {}),
      ...(log.ruleName ? { name: log.ruleName } : {}),
      ...(log.nukidora ? { nukidora: log.nukidora } : {}),
      ...(log.yakuhai ? { yakuhai: Object.fromEntries(Object.entries(log.yakuhai).map(([w, ts]) => [w, ts.map((t) => toMpsz([t]))])) } : {}),
      ...(log.honba ? { honba: { ...log.honba } } : {}),
    },
    source: { platform: log.source.platform, ...(log.source.id ? { id: log.source.id } : {}), ...(log.source.date ? { date: log.source.date } : {}) },
    rounds: [],
  };
  const fileIndex: number[][] = [];
  log.rounds.forEach((r, ri) => {
    const s = initialState(log, ri);
    const events: KaiEvent[] = [];
    const idx: number[] = [];
    r.events.forEach((e, i) => {
      idx[i] = events.length;
      const w = writeEvent(e, s, r.events.slice(0, i));
      if (w !== null) events.push(w);
      apply(s, e);
    });
    fileIndex.push(idx);
    out.rounds.push({
      round: roundName(r.round),
      honba: r.honba,
      sticks: r.sticks,
      ...(r.scores.every((x) => Number.isFinite(x)) ? { scores: [...r.scores] } : {}),
      ...(r.doraIndicators[0] !== undefined ? { dora: toMpsz([r.doraIndicators[0]]) } : {}),
      haipai: r.haipai.map(toMpsz),
      events,
    });
  });
  if (log.finalScores) out.final = [...log.finalScores];
  if (log.start) {
    const { round, event } = log.start;
    out.start = { round, event: fileIndex[round]?.[event] ?? out.rounds[round]?.events.length ?? 0 };
  }
  return out;
}

function writeEvent(e: Event, s: TableState, before: Event[]): KaiEvent | null {
  const one = (t: Tile) => toMpsz([t]);
  switch (e.type) {
    case "draw": {
      const implied = s.pendingRinshan === e.seat;
      const dead = e.rinshan ?? implied;
      if (implied && !dead) return { t: "draw", seat: e.seat, tile: one(e.tile), rinshan: false };
      return `${e.seat}${dead ? "^" : "+"}${one(e.tile)}`;
    }
    case "discard": {
      const plain = defaultTsumogiri(s, e.seat);
      if (e.open) return { t: "riichi", seat: e.seat, tile: one(e.tile), tsumogiri: e.tsumogiri, open: toMpsz(e.open) };
      const mark = e.tsumogiri === plain ? "" : e.tsumogiri === true ? "*" : e.tsumogiri === false ? "." : null;
      if (mark === null) return { t: "discard", seat: e.seat, tile: one(e.tile), tsumogiri: null, ...(e.riichi ? { riichi: true } : {}) };
      return `${e.seat}-${one(e.tile)}${mark}${e.riichi ? "R" : ""}`;
    }
    case "call": {
      const last = lastDiscard(s, before);
      const letter = e.kind === "chi" ? "c" : e.kind === "pon" ? "p" : "k";
      if (last && last.seat === e.from && last.tile === e.called) return `${e.seat}${letter}${toMpsz(e.own)}`;
      return { t: "call", seat: e.seat, kind: e.kind, called: one(e.called), from: e.from, own: toMpsz(e.own) };
    }
    case "kan":
      return e.kind === "ankan" ? `${e.seat}a${toMpsz(e.tiles)}` : `${e.seat}K${one(e.added!)}`;
    case "kita":
      return e.tile === nukiTile(s, e.seat) ? `${e.seat}f` : { t: "kita", seat: e.seat, tile: one(e.tile) };
    case "dora":
      return { t: "dora", indicator: one(e.indicator) };
    case "riichiAccepted":
      return null; // implied by the riichi (readRound puts it back)
    case "agari":
      return {
        t: "agari",
        seat: e.seat,
        from: e.from,
        ...(e.winTile !== undefined ? { tile: one(e.winTile) } : {}),
        deltas: [...e.deltas],
        ...(e.han !== undefined ? { han: e.han } : {}),
        ...(e.fu !== undefined ? { fu: e.fu } : {}),
        ...(e.points !== undefined ? { points: e.points } : {}),
        ...(e.yaku ? { yaku: e.yaku.map((y) => ({ ...y })) } : {}),
        ...(e.uraIndicators ? { ura: toMpsz(e.uraIndicators) } : {}),
      };
    case "ryuukyoku":
      return { t: "ryuukyoku", reason: e.reason, deltas: [...e.deltas], ...(e.tenpai ? { tenpai: [...e.tenpai] } : {}) };
    case "show":
      return { t: "show", seat: e.seat, tiles: toMpsz(e.tiles) };
    case "deadHand":
      return { t: "deadHand", seat: e.seat, why: e.why };
    case "penalty":
      return { t: "penalty", deltas: [...e.deltas], why: e.why, ...(e.ends ? { ends: true } : {}), ...(e.seat !== undefined ? { seat: e.seat } : {}), ...(e.text ? { text: e.text } : {}) };
  }
}
