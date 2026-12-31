/**
 * A Mahjong Soul game record (the raw `fetchGameRecord` reply) → tenhou.net/6 JSON (docs/design/majsoul-fetch.md).
 * 4-player only: a 3-player record throws MajsoulSanma.
 *
 * Ported to TypeScript from AsaChiri/majsoul-naga (https://github.com/AsaChiri/majsoul-naga), MIT License,
 * Copyright (c) 2026 AsaChiri. Permission is hereby granted, free of charge, to any person obtaining a copy of this
 * software and associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following
 * conditions: The above copyright notice and this permission notice shall be included in all copies or substantial
 * portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
 * INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
 * SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import type { Tenhou6 } from "./tenhou6.ts";

export class MajsoulSanma extends Error {
  constructor() {
    super("3-player Mahjong Soul records aren't supported yet");
  }
}

// ---- protobuf, by field number (no schema, so unrelated changes to the game's messages don't matter) ----

type Msg = Map<number, (bigint | Uint8Array)[]>;

function varint(b: Uint8Array, p: { i: number }): bigint {
  let r = 0n;
  for (let shift = 0n; ; shift += 7n) {
    const c = b[p.i++];
    if (c === undefined) throw new Error("truncated record");
    r |= BigInt(c & 0x7f) << shift;
    if (c < 0x80) return r;
  }
}

function decode(b: Uint8Array): Msg {
  const out: Msg = new Map();
  const p = { i: 0 };
  while (p.i < b.length) {
    const tag = Number(varint(b, p));
    const field = tag >>> 3;
    let v: bigint | Uint8Array = 0n;
    if ((tag & 7) === 0) v = varint(b, p);
    else if ((tag & 7) === 2) {
      const n = Number(varint(b, p));
      if (p.i + n > b.length) throw new Error("truncated record");
      v = b.subarray(p.i, (p.i += n));
    } else if ((tag & 7) === 1) p.i += 8;
    else if ((tag & 7) === 5) p.i += 4;
    else throw new Error("not a Mahjong Soul record");
    const list = out.get(field);
    if (list) list.push(v);
    else out.set(field, [v]);
  }
  return out;
}

const utf8 = new TextDecoder();
/** Negative numbers are sent as 64-bit two's complement. */
const signed = (v: bigint) => Number(BigInt.asIntN(64, v));
const blobs = (m: Msg, f: number) => (m.get(f) ?? []).filter((v) => v instanceof Uint8Array);
const int = (m: Msg, f: number) => {
  const v = m.get(f)?.[0];
  return typeof v === "bigint" ? signed(v) : 0;
};
const bool = (m: Msg, f: number) => int(m, f) !== 0;
const strs = (m: Msg, f: number) => blobs(m, f).map((v) => utf8.decode(v));
const str = (m: Msg, f: number) => strs(m, f)[0] ?? "";
const subs = (m: Msg, f: number) => blobs(m, f).map(decode);
const sub = (m: Msg, f: number): Msg => subs(m, f)[0] ?? new Map();
/** Repeated numbers, packed or not. */
function ints(m: Msg, f: number): number[] {
  const out: number[] = [];
  for (const v of m.get(f) ?? []) {
    if (typeof v === "bigint") out.push(signed(v));
    else for (const p = { i: 0 }; p.i < v.length; ) out.push(signed(varint(v, p)));
  }
  return out;
}

// ---- tiles and calls, in tenhou.net/6 codes ----

const TSUMOGIRI = 60;
const SUIT: Record<string, number> = { m: 1, p: 2, s: 3, z: 4 };
/** "5m" → 15, "0m" (red five) → 51. */
function tile(s: string): number {
  const n = Number(s[0]);
  const suit = SUIT[s[1]?.toLowerCase() ?? ""];
  if (!suit || !Number.isInteger(n)) throw new Error(`unknown tile ${s}`);
  return n === 0 ? 50 + suit : 10 * suit + n;
}
const plain = (t: number) => (t > 50 ? 10 * (t - 50) + 5 : t);
/** The called tile, marked with its letter, goes at `at` among the tiles from the hand. */
function call(letter: string, called: number, own: number[], at: number): string {
  const parts = own.map(String);
  parts.splice(at, 0, letter + called);
  return parts.join("");
}

// ---- yaku and scores ----

const WINDS = ["東", "南", "西", "北"];
const YAKU: Record<number, string> = {
  1: "門前清自摸和", 2: "立直", 3: "槍槓", 4: "嶺上開花", 5: "海底摸月", 6: "河底撈魚", 7: "役牌 白", 8: "役牌 發", 9: "役牌 中",
  12: "断幺九", 13: "一盃口", 14: "平和", 15: "混全帯幺九", 16: "一気通貫", 17: "三色同順", 18: "両立直", 19: "三色同刻", 20: "三槓子",
  21: "対々和", 22: "三暗刻", 23: "小三元", 24: "混老頭", 25: "七対子", 26: "純全帯幺九", 27: "混一色", 28: "二盃口", 29: "清一色",
  30: "一発", 31: "ドラ", 32: "赤ドラ", 33: "裏ドラ", 34: "抜きドラ", 35: "天和", 36: "地和", 37: "大三元", 38: "四暗刻", 39: "字一色",
  40: "緑一色", 41: "清老頭", 42: "国士無双", 43: "小四喜", 44: "四槓子", 45: "九蓮宝燈", 46: "八連荘", 47: "純正九蓮宝燈",
  48: "四暗刻単騎", 49: "国士無双１３面", 50: "大四喜", 51: "燕返し", 52: "槓振り", 53: "十二落抬", 54: "五門斉", 55: "三連刻",
  56: "一色三順", 57: "一筒摸月", 58: "九筒撈魚", 59: "人和", 60: "大車輪", 61: "大竹林", 62: "大数隣", 63: "石の上にも三年", 64: "大七星",
};
const DAISANGEN = 37;
const DAISUUSHI = 50;
const ABORTS: Record<number, string> = { 1: "九種九牌", 2: "四風連打", 3: "四家立直", 4: "四開槓" };

interface Hand {
  kyoku: number;
  honba: number;
  sticks: number;
  dealer: number;
  scores: number[];
  doras: number[];
  haipai: number[][];
  draws: (number | string)[][];
  discards: (number | string)[][];
  /** Pons, which an added kan turns into a kan: who called what, and from where. */
  pons: { seat: number; called: number; own: number[]; at: number }[];
  /** The dealer's 14th tile, shown as their first draw. */
  first: number;
  lastDiscarder: number;
  /** A riichi whose discard hasn't passed yet. */
  declared: boolean;
  riichi: number;
  kans: number;
  winds: number[];
  dragons: number[];
  /** Who fed the fourth wind or third dragon set: liable for the yakuman. */
  windFeeder: number;
  dragonFeeder: number;
}

function newHand(m: Msg): Hand {
  const scores = ints(m, 5);
  if (scores.length === 3) throw new MajsoulSanma();
  if (scores.length !== 4) throw new Error(`a hand with ${scores.length} players`);
  const dealer = int(m, 2);
  const haipai = [7, 8, 9, 10].map((f) => strs(m, f).map(tile));
  const first = haipai[dealer]?.pop();
  if (first === undefined) throw new Error("a hand without the dealer's tiles");
  const draws: Hand["draws"] = [[], [], [], []];
  draws[dealer]!.push(first);
  const dora = str(m, 4);
  return {
    kyoku: 4 * int(m, 1) + dealer, honba: int(m, 3), sticks: int(m, 6), dealer, scores,
    doras: (dora ? [dora] : strs(m, 16)).map(tile), haipai, draws, discards: [[], [], [], []], pons: [], first,
    lastDiscarder: -1, declared: false, riichi: 0, kans: 0, winds: [0, 0, 0, 0], dragons: [0, 0, 0, 0], windFeeder: -1, dragonFeeder: -1,
  };
}

/** Reads one hand's events. Returns the tenhou.net/6 entry when the hand ends. */
function feed(h: Hand, name: string, m: Msg): unknown[] | undefined {
  const accept = () => {
    if (h.declared) h.riichi++;
    h.declared = false;
  };
  const dora = (list: string[]) => {
    if (list.length > h.doras.length) h.doras = list.map(tile);
  };
  const honorSet = (t: number, seat: number, feeder: number) => {
    if (t >= 41 && t <= 44 && ++h.winds[seat]! === 4) h.windFeeder = feeder;
    if (t >= 45 && t <= 47 && ++h.dragons[seat]! === 3) h.dragonFeeder = feeder;
  };
  const seat = int(m, 1);

  switch (name) {
    case "RecordDealTile":
      accept();
      dora(strs(m, 6));
      h.draws[seat]!.push(tile(str(m, 2)));
      return;

    case "RecordDiscardTile": {
      const t = tile(str(m, 2));
      // The dealer's first draw is one of their 14 dealt tiles, so the game never calls it tsumogiri.
      const tsumogiri = bool(m, 5) || (seat === h.dealer && h.discards[seat]!.length === 0 && t === h.first);
      const code = tsumogiri ? TSUMOGIRI : t;
      const riichi = bool(m, 3);
      h.discards[seat]!.push(riichi ? `r${code}` : code);
      if (riichi) h.declared = true;
      h.lastDiscarder = seat;
      dora(strs(m, 8));
      return;
    }

    case "RecordChiPengGang": {
      accept();
      const type = int(m, 2);
      const tiles = strs(m, 3).map(tile);
      const called = tiles.pop()!;
      const from = (seat - h.lastDiscarder + 3) % 4; // 0 left, 1 across, 2 right
      if (type === 0) h.draws[seat]!.push(call("c", called, tiles, 0));
      else if (type === 1) {
        honorSet(called, seat, h.lastDiscarder);
        h.pons.push({ seat, called, own: tiles, at: from });
        h.draws[seat]!.push(call("p", called, tiles, from));
      } else if (type === 2) {
        honorSet(called, seat, h.lastDiscarder);
        h.draws[seat]!.push(call("m", called, tiles, from === 2 ? 3 : from));
        h.discards[seat]!.push(0);
        h.kans++;
      } else throw new Error(`unknown call type ${type}`);
      return;
    }

    case "RecordAnGangAddGang": {
      const type = int(m, 2);
      const t = tile(str(m, 3));
      h.lastDiscarder = seat; // a robbed kan pays like a discard
      if (type === 3) {
        const p = plain(t);
        honorSet(p, seat, -1);
        const red = p < 40 && p % 10 === 5 ? 50 + Math.floor(p / 10) : p;
        h.discards[seat]!.push(`${red}${p}${p}a${p}`);
      } else if (type === 2) {
        const pon = h.pons.find((x) => x.seat === seat && plain(x.called) === plain(t));
        if (!pon) throw new Error("an added kan without its pon");
        h.discards[seat]!.push(call("k", t, [...pon.own, pon.called], pon.at));
      } else throw new Error(`unknown kan type ${type}`);
      h.kans++;
      return;
    }

    case "RecordLiuJu": {
      accept();
      const type = seat; // field 1 is the reason here
      const code = type === 1 || type === 2 ? type : h.riichi === 4 ? 3 : h.kans === 4 ? 4 : 0;
      if (!code) throw new Error(`unknown abortive draw ${type}`);
      return entry(h, [ABORTS[code]], []);
    }

    case "RecordNoTile": {
      const delta = [0, 0, 0, 0];
      for (const s of subs(m, 3)) ints(s, 3).forEach((x, i) => (delta[i]! += x));
      return entry(h, [bool(m, 1) ? "流し満貫" : "流局", delta], []);
    }

    case "RecordHule": {
      const wins = subs(m, 1);
      const ura = wins.map((w) => strs(w, 9)).reduce((a, b) => (b.length > a.length ? b : a), []);
      // The first of several rons takes the honba and the riichi sticks.
      return entry(h, ["和了", ...wins.flatMap((w, i) => win(h, w, i === 0 || bool(w, 5)))], ura.map(tile));
    }
  }
}

function win(h: Hand, w: Msg, bonus: boolean): unknown[] {
  const seat = int(w, 4);
  const tsumo = bool(w, 5);
  const oya = bool(w, 6);
  const yakuman = bool(w, 10);
  const han = int(w, 11);
  const fu = int(w, 13);
  const [ron, fromOya, fromKo] = [int(w, 15), int(w, 16), int(w, 17)];
  const yaku = subs(w, 12).map((f) => ({ id: int(f, 3), val: int(f, 2) }));
  const sticks = bonus ? 1000 * (h.riichi + h.sticks) : 0;
  const honba = bonus ? 100 * h.honba : 0;
  const from = tsumo ? seat : h.lastDiscarder;

  const delta = [0, 0, 0, 0];
  if (tsumo) {
    for (let s = 0; s < 4; s++) if (s !== seat) delta[s] = -honba - (s === h.dealer ? fromOya : fromKo);
    delta[seat] = sticks - delta.reduce((a, b) => a + b, 0);
  } else {
    delta[seat] = sticks + 3 * honba + ron;
    delta[from] = -3 * honba - ron;
  }

  // Liability (pao): the feeder pays for the yakuman, or half of a ron.
  let liable = -1;
  const pao = yakuman
    ? yaku.find((y) => (y.id === DAISUUSHI && h.windFeeder !== -1) || (y.id === DAISANGEN && h.dragonFeeder !== -1))
    : undefined;
  if (pao) {
    liable = pao.id === DAISUUSHI ? h.windFeeder : h.dragonFeeder;
    if (tsumo) {
      for (let s = 0; s < 4; s++) {
        if (s === seat || s === liable) continue;
        const relief = honba + pao.val * (oya || s === h.dealer ? 16000 : 8000);
        delta[s]! += relief;
        delta[liable]! -= relief;
      }
    } else {
      const half = 3 * honba + (pao.val * (oya ? 48000 : 32000)) / 2;
      delta[liable]! -= half;
      delta[from]! += half;
    }
  }

  const points = !tsumo ? `${ron}点` : oya ? `${fromKo}点∀` : `${fromKo}-${fromOya}点`;
  const base = !tsumo ? (oya ? ron / 1.5 : ron) : oya ? 2 * fromKo : 2 * fromKo + fromOya; // as a non-dealer's win
  const name = (id: number) =>
    id === 10 ? `自風 ${WINDS[(seat - (h.kyoku % 4) + 4) % 4]}` : id === 11 ? `場風 ${WINDS[Math.floor(h.kyoku / 4)]}` : (YAKU[id] ?? `yaku${id}`);
  return [
    delta,
    [seat, from, liable === -1 ? seat : liable, scoreName(base, han, fu) + points, ...yaku.map((y) => `${name(y.id)}(${yakuman ? "役満" : `${y.val}飜`})`)],
  ];
}

/** `base`: the points as a non-dealer's win. */
export function scoreName(base: number, han: number, fu: number): string {
  if (base >= 32000) return han >= 13 ? "数え役満" : "役満";
  if (base >= 24000) return "三倍満";
  if (base >= 16000) return "倍満";
  if (base >= 12000) return "跳満";
  // A rounded-up mangan (4 han 30 fu, 3 han 60 fu) has no name in tenhou.net/6: give its fu and han.
  if (base >= 8000 && (han >= 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70))) return "満貫";
  return `${fu}符${han}飜`;
}

const entry = (h: Hand, result: unknown[], ura: number[]): unknown[] => [
  [h.kyoku, h.honba, h.sticks], h.scores, h.doras, ura, ...[0, 1, 2, 3].flatMap((s) => [h.haipai[s], h.draws[s], h.discards[s]]), result,
];

export interface MajsoulGame {
  log: Tenhou6 & { title: string[] };
  /** Account id by seat, where a person sat. */
  accounts: (number | undefined)[];
}

export function parseMajsoulRecord(record: Uint8Array): MajsoulGame {
  const res = decode(record);
  const head = sub(res, 3);
  const data = blobs(res, 4)[0];
  if (!data) throw new Error("the record has no log in it");
  // GameConfig.mode.mode: 1 East, 2 South, 11 and 12 the same with three players.
  const mode = int(sub(sub(head, 5), 2), 1);
  if (mode > 10 && mode < 20) throw new MajsoulSanma();

  const name = ["AI", "AI", "AI", "AI"];
  const accounts: MajsoulGame["accounts"] = [undefined, undefined, undefined, undefined];
  for (const a of subs(head, 11)) {
    const seat = int(a, 2);
    if (seat < 0 || seat > 3) continue;
    name[seat] = str(a, 3) || name[seat]!;
    accounts[seat] = int(a, 1) || undefined;
  }
  const sc = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of subs(sub(head, 12), 1)) {
    const seat = int(p, 1);
    if (seat < 0 || seat > 3) continue;
    sc[2 * seat] = int(p, 3);
    sc[2 * seat + 1] = int(p, 2) / 1000;
  }

  // Newer records list actions, older ones the bare events.
  const details = decode(blobs(decode(data), 2)[0] ?? new Uint8Array());
  const old = blobs(details, 1);
  const events = int(details, 2) < 210715 && old.length ? old : subs(details, 3).flatMap((a) => blobs(a, 3).slice(0, 1));
  const log: unknown[][] = [];
  let hand: Hand | undefined;
  for (const e of events) {
    const w = decode(e);
    const event = str(w, 1).replace(/^\.lq\./, "");
    const body = sub(w, 2);
    if (event === "RecordNewRound") hand = newHand(body);
    else if (hand) {
      const done = feed(hand, event, body);
      if (done) {
        log.push(done);
        hand = undefined;
      }
    }
  }
  if (!log.length) throw new Error("the record has no finished hands");

  const disp = `${mode === 1 ? "東" : "南"}喰赤`;
  const end = int(head, 3);
  return {
    log: {
      ref: str(head, 1), name, rule: { disp, aka: 1 }, sc,
      title: [disp, end ? new Date(end * 1000).toISOString().slice(0, 19).replace("T", " ") : ""],
      log: log as unknown as Tenhou6["log"],
    },
    accounts,
  };
}
