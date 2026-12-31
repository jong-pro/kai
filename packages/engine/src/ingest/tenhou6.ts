/**
 * tenhou.net/6 JSON (as produced by majsoul-naga or Tenhou's own viewer) → GameLog.
 *
 * tenhou6 stores each seat's draws and discards as separate lists, so the interleaving (who calls which discard)
 * has to be reconstructed. A call string in a seat's draw list names the tile and, by the position of its letter,
 * the seat it was taken from; after each discard we look for the seat whose next draw entry is a matching call
 * (pon/kan before chi), and check the caller actually holds the tiles.
 */
import type { Event, GameLog, Round } from "../log.ts";
import { kind, removeTile, type Tile } from "../tiles.ts";
import { yakuFromJa } from "../yaku.ts";

type Entry = number | string;
type Kyoku = unknown[];

/** One open riichi (D-025): `round` indexes `log`; `tiles` are the tiles shown, Tenhou codes. */
export interface OpenRiichiEntry {
  round: number;
  seat: number;
  tiles: number[];
}

export interface Tenhou6 {
  title?: string[];
  name?: string[];
  rule?: { disp?: string; aka?: number; aka51?: number; aka52?: number; aka53?: number };
  ref?: string;
  sc?: number[];
  log: Kyoku[];
  /** Kai's additions, ignored by Tenhou's viewers (D-025). */
  kai?: { v?: number; openRiichi?: OpenRiichiEntry[] };
}

const TILE_CODE = /^(1[1-9]|2[1-9]|3[1-9]|4[1-7]|5[1-3])$/;

/** The `kai.openRiichi` entries, checked for shape and grouped by round index. */
function openRiichiByRound(json: Tenhou6, players: number): Map<number, Map<number, Tile[]>> {
  const out = new Map<number, Map<number, Tile[]>>();
  const list = json.kai?.openRiichi;
  if (list === undefined) return out;
  if (!Array.isArray(list)) throw new Error("kai.openRiichi must be a list");
  for (const e of list) {
    const where = `kai.openRiichi round ${e?.round} seat ${e?.seat}`;
    if (!Number.isInteger(e?.round) || e.round < 0 || e.round >= json.log.length) throw new Error(`${where}: no such round`);
    if (!Number.isInteger(e.seat) || e.seat < 0 || e.seat >= players) throw new Error(`${where}: no such seat`);
    if (!Array.isArray(e.tiles) || e.tiles.length === 0 || !e.tiles.every((t) => TILE_CODE.test(String(t))))
      throw new Error(`${where}: tiles must be Tenhou tile codes`);
    const seats = out.get(e.round) ?? new Map<number, Tile[]>();
    if (seats.has(e.seat)) throw new Error(`${where}: listed twice`);
    seats.set(e.seat, [...e.tiles]);
    out.set(e.round, seats);
  }
  return out;
}

const pairs = (s: string): number[] => (s.match(/\d\d/g) ?? []).map(Number);

interface ParsedCall {
  letter: "c" | "p" | "m" | "k" | "a" | "f";
  called: Tile;
  tiles: Tile[];
  /** Index of the letter in the string; encodes the source seat. */
  index: number;
}

export function parseCall(s: string): ParsedCall {
  const index = s.search(/[cpmkaf]/);
  if (index < 0) throw new Error(`not a call: ${s}`);
  const letter = s[index] as ParsedCall["letter"];
  return { letter, called: Number(s.slice(index + 1, index + 3)), tiles: pairs(s), index };
}

/** Source seat of a chi/pon/daiminkan by `who`, from the letter position. */
function sourceSeat(c: ParsedCall, who: number, n: number): number | undefined {
  const kami = (who + n - 1) % n;
  const toimen = (who + 2) % 4; // four seats even in sanma, where north is empty
  const shimo = (who + 1) % n;
  if (c.letter === "c") return c.index === 0 ? kami : undefined;
  if (c.letter === "p") return c.index === 0 ? kami : c.index === 2 ? toimen : c.index === 4 ? shimo : undefined;
  if (c.letter === "m") return c.index === 0 ? kami : c.index === 2 ? toimen : c.index === 6 ? shimo : undefined;
  return undefined;
}

/** Where a tenhou.net/6 log came from, by its ref: Tenhou "2026110704gm-0001-0000-7d66651a", Mahjong Soul "261127-<uuid>". */
export function platformOf(ref: string | undefined): GameLog["source"]["platform"] {
  if (!ref) return "other";
  if (/^\d{10}gm-[0-9a-f]{4}-\d{4}-[0-9a-f]{8}$/.test(ref)) return "tenhou";
  if (/^\d{6}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ref)) return "majsoul";
  return "other";
}

export function parseTenhou6(json: Tenhou6, platform: GameLog["source"]["platform"] = platformOf(json.ref)): GameLog {
  const first = json.log[0];
  if (!first) throw new Error("empty log");
  // Sanma comes with three seats, or with four and an empty north (as tensoul writes it for Tenhou's viewer).
  const seats = (first.length - 5) / 3;
  if (seats !== 3 && seats !== 4) throw new Error(`unexpected kyoku length ${first.length}`);
  const players = seats === 4 && json.log.every((k) => Array.isArray(k[13]) && k[13].length === 0) ? 3 : seats;
  const disp = json.rule?.disp ?? "";
  const open = openRiichiByRound(json, players);
  const rounds = json.log.map((k, i) => {
    const r = convertKyoku(k, players, open.get(i), i);
    for (const seat of open.get(i)?.keys() ?? [])
      if (!r.events.some((e) => e.type === "discard" && e.riichi && e.seat === seat))
        throw new Error(`kai.openRiichi round ${i} seat ${seat}: that seat doesn't declare riichi in that round`);
    return r;
  });
  return {
    source: { platform, id: json.ref ?? "" },
    players,
    names: (json.name ?? []).slice(0, players),
    aka: Boolean(json.rule?.aka ?? json.rule?.aka51 ?? true),
    length: disp.includes("南") ? "south" : disp.includes("東") ? "east" : undefined,
    rounds,
    finalScores: json.sc ? Array.from({ length: players }, (_, i) => json.sc![2 * i]!) : undefined,
  };
}

function convertKyoku(k: Kyoku, n: 3 | 4, open?: Map<number, Tile[]>, logIndex = 0): Round {
  const [info, scores, dora] = k as [number[], number[], number[]];
  const haipai = Array.from({ length: n }, (_, s) => [...(k[4 + 3 * s] as number[])]);
  const draws = Array.from({ length: n }, (_, s) => k[5 + 3 * s] as Entry[]);
  const discs = Array.from({ length: n }, (_, s) => k[6 + 3 * s] as Entry[]);
  const result = k.at(-1) as unknown[];
  const round: Round = {
    round: info[0]!,
    honba: info[1]!,
    sticks: info[2]!,
    dealer: info[0]! % 4,
    scores: scores.slice(0, n),
    doraIndicators: [dora[0]!],
    haipai: haipai.map((h) => [...h]),
    events: [],
  };
  const ev = round.events;
  const hands = haipai;
  const di = new Array<number>(n).fill(0);
  const ki = new Array<number>(n).fill(0);
  let doraIdx = 1;
  const revealDora = () => {
    const ind = dora[doraIdx++];
    if (ind !== undefined) ev.push({ type: "dora", indicator: ind });
  };
  let pendingDora = 0;
  let p = round.dealer;
  let needDraw = true;
  let drawn: Tile | undefined;

  for (let guard = 0; guard < 1000; guard++) {
    if (needDraw) {
      const d = draws[p]![di[p]!];
      if (d === undefined) break;
      if (typeof d !== "number") throw new Error(`round ${round.round}-${round.honba}: seat ${p} expected a draw, got ${d}`);
      di[p]!++;
      drawn = d;
      hands[p]!.push(d);
      ev.push({ type: "draw", seat: p, tile: d });
    }
    const act = discs[p]![ki[p]!];
    if (act === undefined) break;
    ki[p]!++;
    needDraw = true;

    if (typeof act === "string" && /[akf]/.test(act)) {
      const c = parseCall(act);
      if (c.letter === "f") {
        removeTile(hands[p]!, c.called);
        ev.push({ type: "kita", seat: p, tile: c.called });
      } else if (c.letter === "a") {
        for (const t of c.tiles) removeTile(hands[p]!, t);
        ev.push({ type: "kan", seat: p, kind: "ankan", tiles: c.tiles });
        revealDora();
      } else {
        removeTile(hands[p]!, c.called);
        ev.push({ type: "kan", seat: p, kind: "kakan", tiles: c.tiles, added: c.called });
        pendingDora++;
      }
      continue; // rinshan draw by the same seat
    }

    const riichi = typeof act === "string" && act.startsWith("r");
    const raw = riichi ? Number((act as string).slice(1)) : (act as number);
    if (raw === 0) throw new Error(`round ${round.round}: unexpected kan placeholder for seat ${p}`);
    const tsumogiri = raw === 60;
    const tile = tsumogiri ? drawn! : raw;
    removeTile(hands[p]!, tile);
    const shown = riichi ? open?.get(p) : undefined;
    if (shown) {
      const probe = [...hands[p]!];
      for (const t of shown) {
        try {
          removeTile(probe, t);
        } catch {
          throw new Error(`kai.openRiichi round ${logIndex} seat ${p}: tile ${t} is not in the hand after the riichi discard`);
        }
      }
    }
    ev.push(shown ? { type: "discard", seat: p, tile, tsumogiri, riichi, open: [...shown] } : { type: "discard", seat: p, tile, tsumogiri, riichi });
    while (pendingDora > 0) {
      revealDora();
      pendingDora--;
    }

    // Who calls it?
    let caller: { q: number; c: ParsedCall; own: Tile[] } | undefined;
    for (let off = 1; off < n; off++) {
      const q = (p + off) % n;
      const next = draws[q]![di[q]!];
      if (typeof next !== "string") continue;
      const c = parseCall(next);
      if (sourceSeat(c, q, n) !== p || kind(c.called) !== kind(tile)) continue;
      const own = [...c.tiles];
      own.splice(own.indexOf(c.called), 1);
      const probe = [...hands[q]!];
      try {
        for (const t of own) removeTile(probe, t);
      } catch {
        continue;
      }
      if (!caller || caller.c.letter === "c") caller = { q, c, own };
    }

    if (riichi) {
      // Riichi stands unless this discard is the winning tile.
      const ronOnIt = !caller && isRonOn(result, p) && nothingAfter(draws, di, discs, ki, n);
      if (!ronOnIt) ev.push({ type: "riichiAccepted", seat: p });
    }

    if (caller) {
      const { q, c, own } = caller;
      di[q]!++;
      for (const t of own) removeTile(hands[q]!, t);
      const kindName = c.letter === "c" ? "chi" : c.letter === "p" ? "pon" : "daiminkan";
      ev.push({ type: "call", seat: q, kind: kindName, called: c.called, own, from: p });
      p = q;
      if (c.letter === "m") {
        if (discs[q]![ki[q]!] === 0) ki[q]!++;
        pendingDora++;
        needDraw = true;
      } else {
        needDraw = false;
      }
      continue;
    }
    p = (p + 1) % n;
  }

  for (let s = 0; s < n; s++) {
    if (discs[s]![ki[s]!] !== undefined) {
      throw new Error(`round ${round.round}-${round.honba}: seat ${s} has unreplayed discards from ${ki[s]}`);
    }
    const leftover = draws[s]!.slice(di[s]!);
    if (leftover.length > 0) throw new Error(`round ${round.round}-${round.honba}: seat ${s} has unreplayed draws ${leftover}`);
  }

  pushResult(ev, result, n, (k[3] as number[]) ?? []);
  return round;
}

function isRonOn(result: unknown[], discarder: number): boolean {
  if (result[0] !== "和了") return false;
  for (let i = 2; i < result.length; i += 2) {
    const r = result[i] as number[];
    if (r[0] !== r[1] && r[1] === discarder) return true;
  }
  return false;
}

function nothingAfter(draws: Entry[][], di: number[], discs: Entry[][], ki: number[], n: number): boolean {
  for (let s = 0; s < n; s++) if (draws[s]![di[s]!] !== undefined || discs[s]![ki[s]!] !== undefined) return false;
  return true;
}

function pushResult(ev: Event[], result: unknown[], n: number, ura: number[]): void {
  const kindStr = result[0] as string;
  if (kindStr === "和了") {
    let lastDiscard: Tile | undefined;
    let lastDraw: Tile | undefined;
    for (let i = ev.length - 1; i >= 0; i--) {
      const e = ev[i]!;
      if (lastDiscard === undefined && e.type === "discard") lastDiscard = e.tile;
      if (lastDraw === undefined && e.type === "draw") lastDraw = e.tile;
    }
    for (let i = 1; i + 1 < result.length; i += 2) {
      const deltas = (result[i] as number[]).slice(0, n);
      const [who, from, , text, ...yakuText] = result[i + 1] as [number, number, number, string, ...string[]];
      const tsumo = who === from;
      const fuHan = /(\d+)符(\d+)飜/.exec(text ?? "");
      const yaku = yakuText.map(yakuFromJa).filter((y) => y.han > 0);
      ev.push({
        type: "agari",
        seat: who,
        from,
        winTile: tsumo ? lastDraw : lastDiscard,
        deltas,
        han: yaku.reduce((n, y) => n + y.han, 0),
        fu: fuHan ? Number(fuHan[1]) : undefined,
        points: pointsFromText(text ?? "", n),
        yaku,
        uraIndicators: ura.length ? [...ura] : undefined,
      });
    }
  } else {
    const deltas = Array.isArray(result[1]) ? (result[1] as number[]).slice(0, n) : new Array<number>(n).fill(0);
    ev.push({ type: "ryuukyoku", reason: kindStr, deltas });
  }
}

/** "40符2飜700-1300点" → 2700; "満貫8000点" → 8000; "1300点∀" (dealer tsumo, all pay) → 3900 for 4p. */
function pointsFromText(text: string, players = 4): number | undefined {
  const m = /(\d+)(?:-(\d+))?点(∀)?$/.exec(text);
  if (!m) return undefined;
  const a = Number(m[1]);
  if (m[2]) return a * (players - 2) + Number(m[2]);
  if (m[3]) return a * (players - 1);
  return a;
}
