/**
 * Tenhou mjlog XML (<mjloggm ver="2.3">) → GameLog. Handles 4-player and sanma, red fives, calls, kans, kita,
 * riichi, multiple ron, abortive draws.
 */
import type { Event, GameLog, Round } from "../log.ts";
import { fromKind, type Tile } from "../tiles.ts";
import { yakuFromTenhouId } from "../yaku.ts";

interface Tag {
  name: string;
  attrs: Record<string, string>;
}

function* tags(xml: string): Generator<Tag> {
  const re = /<([A-Za-z]+\d*)((?:\s+[a-zA-Z0-9]+="[^"]*")*)\s*\/?>/g;
  for (const m of xml.matchAll(re)) {
    const attrs: Record<string, string> = {};
    for (const a of m[2]!.matchAll(/([a-zA-Z0-9]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!;
    yield { name: m[1]!, attrs };
  }
}

const ints = (s: string | undefined): number[] => (s ? s.split(",").filter((x) => x !== "").map(Number) : []);

export function parseMjlog(xml: string, id = ""): GameLog {
  let players: 3 | 4 = 4;
  let aka = true;
  let length: "east" | "south" | undefined;
  let names: string[] = [];
  let finalScores: number[] | undefined;
  const rounds: Round[] = [];
  let cur: Round | undefined;
  const lastDraw: (number | undefined)[] = [];
  const pendingRiichi = new Set<number>();

  const code = (id136: number): Tile => {
    if (aka && (id136 === 16 || id136 === 52 || id136 === 88)) return 51 + (id136 === 16 ? 0 : id136 === 52 ? 1 : 2);
    return fromKind(id136 >> 2);
  };
  const push = (e: Event) => {
    if (!cur) throw new Error(`event ${e.type} before INIT`);
    cur.events.push(e);
  };

  for (const t of tags(xml)) {
    const a = t.attrs;
    if (t.name === "GO") {
      const type = Number(a.type ?? 0);
      players = type & 0x10 ? 3 : 4;
      aka = !(type & 0x02);
      length = type & 0x08 ? "south" : "east";
    } else if (t.name === "UN" && a.n0 !== undefined && names.length === 0) {
      names = [a.n0, a.n1, a.n2, a.n3].slice(0, players).map((n) => decodeURIComponent(n ?? ""));
    } else if (t.name === "INIT") {
      const seed = ints(a.seed);
      const ten = ints(a.ten).slice(0, players).map((x) => x * 100);
      const haipai: Tile[][] = [];
      for (let s = 0; s < players; s++) haipai.push(ints(a[`hai${s}`]).map(code));
      cur = {
        round: seed[0]!,
        honba: seed[1]!,
        sticks: seed[2]!,
        dealer: Number(a.oya),
        scores: ten,
        doraIndicators: [code(seed[5]!)],
        haipai,
        events: [],
      };
      rounds.push(cur);
      lastDraw.length = 0;
      pendingRiichi.clear();
    } else if (/^[TUVW]\d+$/.test(t.name)) {
      const seat = "TUVW".indexOf(t.name[0]!);
      const id136 = Number(t.name.slice(1));
      lastDraw[seat] = id136;
      push({ type: "draw", seat, tile: code(id136) });
    } else if (/^[DEFG]\d+$/.test(t.name)) {
      const seat = "DEFG".indexOf(t.name[0]!);
      const id136 = Number(t.name.slice(1));
      const riichi = pendingRiichi.delete(seat);
      push({ type: "discard", seat, tile: code(id136), tsumogiri: lastDraw[seat] === id136, riichi });
      lastDraw[seat] = undefined;
    } else if (t.name === "N") {
      const who = Number(a.who);
      push(decodeMeld(who, Number(a.m), players, code));
      lastDraw[who] = undefined;
    } else if (t.name === "REACH") {
      const who = Number(a.who);
      if (a.step === "1") pendingRiichi.add(who);
      else push({ type: "riichiAccepted", seat: who });
    } else if (t.name === "DORA") {
      push({ type: "dora", indicator: code(Number(a.hai)) });
    } else if (t.name === "AGARI") {
      const sc = ints(a.sc);
      const deltas = Array.from({ length: players }, (_, s) => (sc[2 * s + 1] ?? 0) * 100);
      const yv = ints(a.yaku);
      const yaku: { id: string; han: number }[] = [];
      for (let i = 0; i + 1 < yv.length; i += 2) if (yv[i + 1]! > 0) yaku.push({ id: yakuFromTenhouId(yv[i]!), han: yv[i + 1]! });
      for (const y of ints(a.yakuman)) yaku.push({ id: yakuFromTenhouId(y), han: 13 });
      const ten = ints(a.ten);
      push({
        type: "agari",
        seat: Number(a.who),
        from: Number(a.fromWho),
        winTile: a.machi !== undefined ? code(Number(a.machi)) : undefined,
        deltas,
        han: yaku.reduce((n, y) => n + y.han, 0),
        fu: ten[0],
        points: ten[1],
        yaku,
        uraIndicators: a.doraHaiUra ? ints(a.doraHaiUra).map(code) : undefined,
      });
      if (a.owari) finalScores = owari(a.owari, players);
    } else if (t.name === "RYUUKYOKU") {
      const sc = ints(a.sc);
      const deltas = Array.from({ length: players }, (_, s) => (sc[2 * s + 1] ?? 0) * 100);
      const tenpai = Array.from({ length: players }, (_, s) => s).filter((s) => a[`hai${s}`] !== undefined);
      push({ type: "ryuukyoku", reason: a.type ?? "exhaustive", deltas, tenpai });
      if (a.owari) finalScores = owari(a.owari, players);
    }
  }
  return { source: { platform: "tenhou", id }, players, names, aka, length, rounds, finalScores };
}

function owari(s: string, players: number): number[] {
  const v = ints(s);
  return Array.from({ length: players }, (_, i) => v[2 * i]! * 100);
}

/** Decode Tenhou's meld bitfield `m` for seat `who`. */
export function decodeMeld(who: number, m: number, players: 3 | 4, code: (id136: number) => Tile): Event {
  const rel = m & 3;
  // Relative seat (1 shimocha, 2 toimen, 3 kamicha) counts four seats even in sanma, where north is empty.
  const from = (who + rel) % 4;
  if (m & 0x4) {
    // chi
    let t = (m & 0xfc00) >> 10;
    const r = t % 3;
    t = Math.floor(t / 3);
    const base = Math.floor(t / 7) * 9 + (t % 7);
    const offs = [(m & 0x18) >> 3, (m & 0x60) >> 5, (m & 0x180) >> 7];
    const ids = offs.map((o, i) => (base + i) * 4 + o);
    return { type: "call", seat: who, kind: "chi", called: code(ids[r]!), own: ids.filter((_, i) => i !== r).map(code), from };
  }
  if (m & 0x8 || m & 0x10) {
    // pon or kakan
    const unused = (m & 0x60) >> 5;
    let t = (m & 0xfe00) >> 9;
    const r = t % 3;
    t = Math.floor(t / 3);
    const ids = [0, 1, 2, 3].filter((i) => i !== unused).map((i) => t * 4 + i);
    if (m & 0x8) {
      return { type: "call", seat: who, kind: "pon", called: code(ids[r]!), own: ids.filter((_, i) => i !== r).map(code), from };
    }
    const added = t * 4 + unused;
    return { type: "kan", seat: who, kind: "kakan", tiles: [...ids, added].map(code), added: code(added) };
  }
  if (m & 0x20) {
    return { type: "kita", seat: who, tile: code(m >> 8) };
  }
  // ankan or daiminkan
  const hai0 = m >> 8;
  const t = hai0 >> 2;
  const ids = [0, 1, 2, 3].map((i) => t * 4 + i);
  if (rel === 0) return { type: "kan", seat: who, kind: "ankan", tiles: ids.map(code) };
  return { type: "call", seat: who, kind: "daiminkan", called: code(hai0), own: ids.filter((x) => x !== hai0).map(code), from };
}
