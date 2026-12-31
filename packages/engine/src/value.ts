/**
 * Hand value: yaku, fu and points of a complete hand, and the value of each wait of a tenpai hand.
 * Rules: Tenhou/Mahjong Soul defaults — open tanyao, red fives, no double yakuman, kazoe yakuman at 13 han,
 * kiriage mangan off. Sanma scores tsumo the Tenhou way (the absent seat's share is lost).
 */
import { yakuhaiId } from "./yaku.ts";
import { doraOf, fromKind, isRed, kind, POCCHI, toCounts, type Tile } from "./tiles.ts";

export type MeldKind = "chi" | "pon" | "daiminkan" | "ankan" | "kakan";

export interface FixedMeld {
  kind: MeldKind;
  tiles: Tile[];
}

export interface WinContext {
  /** Concealed tiles including the winning tile. */
  concealed: Tile[];
  melds: FixedMeld[];
  winTile: Tile;
  tsumo: boolean;
  /** 0 E, 1 S, 2 W, 3 N. */
  seatWind: number;
  roundWind: number;
  dealer: boolean;
  players?: 3 | 4;
  riichi?: boolean;
  doubleRiichi?: boolean;
  /** Open riichi (D-025): 2 han in place of riichi (or double riichi). */
  openRiichi?: boolean;
  ippatsu?: boolean;
  haitei?: boolean;
  houtei?: boolean;
  rinshan?: boolean;
  chankan?: boolean;
  doraIndicators: Tile[];
  uraIndicators?: Tile[];
  /** Nukidora set aside (each one dora). */
  kita?: number;
  /** What those are; Norths when left out. */
  nuki?: "north" | "flower";
  /** Kinds that are yakuhai for every player, dragons aside; the round wind when left out (D-041). */
  yakuhai?: number[];
}

/**
 * One line of the fu count. `base` 20; `closed-ron` +10 (menzen kafu); `tsumo` +2; `set` a triplet or quad (its kind,
 * open or concealed, kan or not); `pair` a yakuhai pair (its kind; a double-wind pair appears twice); `wait` an edge,
 * closed or single wait; `chiitoitsu` the flat 25; `pinfu-tsumo` the flat 20; `open-pinfu` an open hand's 20 raised
 * to 30. The total is rounded up to the next 10 (`round-up`) except for chiitoitsu.
 */
export type FuPart =
  | { id: "base" | "closed-ron" | "tsumo" | "chiitoitsu" | "pinfu-tsumo" | "open-pinfu" | "round-up"; fu: number }
  | { id: "set"; fu: number; k: number; open: boolean; kan: boolean }
  | { id: "pair"; fu: number; k: number; why: "dragon" | "seat" | "round" | "yakuhai" }
  | { id: "wait"; fu: number; wait: "kanchan" | "penchan" | "tanki" };

export interface HandValue {
  yaku: { id: string; han: number }[];
  han: number;
  fu: number;
  /** Ron: what the discarder pays. Tsumo: the total paid by everyone. Before honba and sticks. */
  points: number;
  /** Tsumo payments: [from dealer, from each non-dealer] (non-dealer winner) or [each] (dealer winner). */
  tsumoPayments?: number[];
  limit?: "mangan" | "haneman" | "baiman" | "sanbaiman" | "yakuman";
  yakuman: number;
  /** Han from dora, red fives, ura and kita (counted only when there's a yaku). */
  doraHan: number;
  /** How the fu was counted (absent for yakuman). Parts sum to `fu`. */
  fuParts?: FuPart[];
}

type Group =
  | { t: "run"; k: number; open: boolean }
  | { t: "set"; k: number; open: boolean; kan: boolean }
  | { t: "pair"; k: number };

const isTermHonor = (k: number) => k >= 27 || k % 9 === 0 || k % 9 === 8;
const isHonorK = (k: number) => k >= 27;
const groupKinds = (g: Group) => (g.t === "run" ? [g.k, g.k + 1, g.k + 2] : [g.k]);

/** All decompositions of 34-counts into runs/sets plus exactly one pair. */
function decompose(c: number[]): Group[][] {
  const out: Group[][] = [];
  const cur: Group[] = [];
  const rec = (i: number) => {
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      out.push([...cur]);
      return;
    }
    if (c[i]! >= 3) {
      c[i]! -= 3;
      cur.push({ t: "set", k: i, open: false, kan: false });
      rec(i);
      cur.pop();
      c[i]! += 3;
    }
    if (i < 27 && i % 9 <= 6 && c[i + 1]! > 0 && c[i + 2]! > 0) {
      c[i]!--, c[i + 1]!--, c[i + 2]!--;
      cur.push({ t: "run", k: i, open: false });
      rec(i);
      cur.pop();
      c[i]!++, c[i + 1]!++, c[i + 2]!++;
    }
  };
  for (let p = 0; p < 34; p++) {
    if (c[p]! < 2) continue;
    c[p]! -= 2;
    cur.push({ t: "pair", k: p });
    rec(0);
    cur.pop();
    c[p]! += 2;
  }
  return out;
}

function meldGroup(m: FixedMeld): Group {
  const ks = m.tiles.map(kind).sort((a, b) => a - b);
  if (m.kind === "chi") return { t: "run", k: ks[0]!, open: true };
  return { t: "set", k: ks[0]!, open: m.kind !== "ankan", kan: m.kind !== "pon" };
}

function countDora(all: Tile[], ctx: WinContext): { dora: number; aka: number; ura: number } {
  const count = (inds: Tile[]) =>
    inds.reduce((n, ind) => n + all.filter((t) => kind(t) === kind(doraOf(ind))).length, 0);
  let dora = count(ctx.doraIndicators);
  let ura = ctx.uraIndicators ? count(ctx.uraIndicators) : 0;
  // Tiles set aside are dora like any other when an indicator points to them, on top of one each as nukidora.
  const aside = (inds: Tile[] = []) => (ctx.kita ?? 0) * inds.filter((ind) => kind(doraOf(ind)) === (ctx.nuki === "flower" ? 34 : 30)).length;
  dora += aside(ctx.doraIndicators);
  ura += aside(ctx.uraIndicators);
  return { dora, aka: all.filter(isRed).length, ura };
}

/** Points from han/fu. */
export function scorePoints(
  han: number,
  fu: number,
  dealer: boolean,
  tsumo: boolean,
  yakuman = 0,
  players: 3 | 4 = 4,
): Pick<HandValue, "points" | "tsumoPayments" | "limit"> {
  let base: number;
  let limit: HandValue["limit"];
  if (yakuman > 0) (base = 8000 * yakuman), (limit = "yakuman");
  else if (han >= 13) (base = 8000), (limit = "yakuman");
  else if (han >= 11) (base = 6000), (limit = "sanbaiman");
  else if (han >= 8) (base = 4000), (limit = "baiman");
  else if (han >= 6) (base = 3000), (limit = "haneman");
  else {
    base = fu * 2 ** (han + 2);
    if (han >= 5 || base > 2000) (base = 2000), (limit = "mangan");
  }
  const up = (x: number) => Math.ceil(x / 100) * 100;
  if (!tsumo) return { points: up(base * (dealer ? 6 : 4)), limit };
  if (dealer) {
    const each = up(base * 2);
    return { points: each * (players - 1), tsumoPayments: [each], limit };
  }
  const fromDealer = up(base * 2);
  const fromOther = up(base);
  return { points: fromDealer + fromOther * (players - 2), tsumoPayments: [fromDealer, fromOther], limit };
}

/** The shiro pocchi drawn in riichi stands for any tile (D-040); otherwise it is a White. */
export const pocchiIsWild = (ctx: Pick<WinContext, "winTile" | "tsumo" | "riichi" | "openRiichi">) =>
  ctx.winTile === POCCHI && ctx.tsumo && Boolean(ctx.riichi || ctx.openRiichi);

/** Best-scoring interpretation of a complete hand, or null if it isn't complete or has no yaku. */
export function handValue(ctx: WinContext): HandValue | null {
  if (pocchiIsWild(ctx)) {
    const rest = [...ctx.concealed];
    rest.splice(rest.indexOf(POCCHI), 1);
    return waitValues({ ...ctx }, rest).reduce<HandValue | null>((best, w) => {
      const v = w.tsumo;
      return v && (!best || v.points > best.points || (v.points === best.points && v.han > best.han)) ? v : best;
    }, null);
  }
  const c = toCounts(ctx.concealed);
  const closed = ctx.melds.every((m) => m.kind === "ankan");
  const all = [...ctx.concealed, ...ctx.melds.flatMap((m) => m.tiles)];
  const d = countDora(all, ctx);
  const doraHan = d.dora + d.aka + d.ura + (ctx.kita ?? 0);
  const situational: { id: string; han: number }[] = [];
  if (ctx.openRiichi) situational.push({ id: "open-riichi", han: 2 });
  else if (ctx.doubleRiichi) situational.push({ id: "double-riichi", han: 2 });
  else if (ctx.riichi) situational.push({ id: "riichi", han: 1 });
  if (ctx.ippatsu) situational.push({ id: "ippatsu", han: 1 });
  if (ctx.tsumo && closed) situational.push({ id: "menzen-tsumo", han: 1 });
  if (ctx.haitei && ctx.tsumo && !ctx.rinshan) situational.push({ id: "haitei", han: 1 });
  if (ctx.houtei && !ctx.tsumo) situational.push({ id: "houtei", han: 1 });
  if (ctx.rinshan && ctx.tsumo) situational.push({ id: "rinshan", han: 1 });
  if (ctx.chankan && !ctx.tsumo) situational.push({ id: "chankan", han: 1 });

  const candidates: HandValue[] = [];
  const finish = (yaku: { id: string; han: number }[], fu: number, yakuman: number, fuParts?: FuPart[]) => {
    if (yakuman === 0 && yaku.length === 0) return;
    let han = yaku.reduce((n, y) => n + y.han, 0);
    const list = [...yaku];
    if (yakuman === 0) {
      han += doraHan;
      if (d.dora) list.push({ id: "dora", han: d.dora });
      if (d.aka) list.push({ id: "aka", han: d.aka });
      if (d.ura) list.push({ id: "ura", han: d.ura });
      if (ctx.kita) list.push({ id: ctx.nuki === "flower" ? "flower" : "kita", han: ctx.kita });
    }
    const p = scorePoints(han, fu, ctx.dealer, ctx.tsumo, yakuman, ctx.players ?? 4);
    candidates.push({ yaku: list, han, fu, yakuman, doraHan: yakuman ? 0 : doraHan, ...p, ...(yakuman ? {} : { fuParts }) });
  };

  // Kokushi
  if (closed && ctx.melds.length === 0) {
    const th = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    if (th.every((k) => c[k]! >= 1) && th.reduce((n, k) => n + c[k]!, 0) === 14) {
      finish([{ id: "kokushi", han: 13 }], 0, 1);
    }
  }
  // Chiitoitsu
  if (ctx.melds.length === 0 && c.filter((n) => n === 2).length === 7) {
    const yaku = [...situational, { id: "chiitoitsu", han: 2 }];
    const ks = c.flatMap((n, k) => (n ? [k] : []));
    if (ks.every((k) => k >= 27)) finish([{ id: "tsuuiisou", han: 13 }], 25, 1);
    else {
      if (ks.every((k) => !isTermHonor(k))) yaku.push({ id: "tanyao", han: 1 });
      if (ks.every(isTermHonor)) yaku.push({ id: "honroutou", han: 2 });
      yaku.push(...flushYaku(ks, true));
      finish(yaku, 25, 0, [{ id: "chiitoitsu", fu: 25 }]);
    }
  }
  // Standard
  const fixed = ctx.melds.map(meldGroup);
  const winK = kind(ctx.winTile);
  for (const dec of decompose(c)) {
    const groups0 = [...dec, ...fixed];
    if (groups0.filter((g) => g.t !== "pair").length !== 4) continue;
    // Each concealed group containing the winning tile is a possible wait.
    const waits: { gi: number; wait: "ryanmen" | "kanchan" | "penchan" | "shanpon" | "tanki" }[] = [];
    dec.forEach((g, gi) => {
      if (g.t === "pair" && g.k === winK) waits.push({ gi, wait: "tanki" });
      if (g.t === "set" && g.k === winK) waits.push({ gi, wait: "shanpon" });
      if (g.t === "run" && winK >= g.k && winK <= g.k + 2) {
        const pos = winK - g.k;
        const n = g.k % 9;
        const wait = pos === 1 ? "kanchan" : (pos === 0 && n === 6) || (pos === 2 && n === 0) ? "penchan" : "ryanmen";
        waits.push({ gi, wait });
      }
    });
    for (const w of waits) {
      const groups = groups0.map((g, i) =>
        // A set completed by ron is open for fu/sanankou purposes.
        i === w.gi && g.t === "set" && !ctx.tsumo ? { ...g, open: true } : g,
      );
      scoreStandard(groups, w.wait, ctx, closed, situational, finish);
    }
  }
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.points - a.points || b.han - a.han || b.fu - a.fu)[0]!;
}

function flushYaku(kinds: number[], closed: boolean): { id: string; han: number }[] {
  const suits = new Set(kinds.filter((k) => k < 27).map((k) => Math.floor(k / 9)));
  if (suits.size !== 1) return [];
  const honors = kinds.some((k) => k >= 27);
  return honors ? [{ id: "honitsu", han: closed ? 3 : 2 }] : [{ id: "chinitsu", han: closed ? 6 : 5 }];
}

function scoreStandard(
  groups: Group[],
  wait: string,
  ctx: WinContext,
  closed: boolean,
  situational: { id: string; han: number }[],
  finish: (y: { id: string; han: number }[], fu: number, yakuman: number, fuParts?: FuPart[]) => void,
) {
  const pair = groups.find((g) => g.t === "pair")!;
  const melds = groups.filter((g) => g.t !== "pair") as Exclude<Group, { t: "pair" }>[];
  const runs = melds.filter((g) => g.t === "run");
  const sets = melds.filter((g) => g.t === "set") as Extract<Group, { t: "set" }>[];
  const kinds = groups.flatMap(groupKinds);
  const seatK = 27 + ctx.seatWind;
  const roundK = 27 + ctx.roundWind;
  const everyone = ctx.yakuhai ?? [roundK];
  const yakuhaiPair = (k: number) => k >= 31 || k === seatK || everyone.includes(k);
  const concealedSets = sets.filter((g) => !g.open).length;
  const kans = sets.filter((g) => g.kan).length;

  // Yakuman
  let ym = 0;
  const ymList: { id: string; han: number }[] = [];
  const addY = (id: string) => (ym++, ymList.push({ id, han: 13 }));
  const dragonSets = sets.filter((g) => g.k >= 31).length;
  const windSets = sets.filter((g) => g.k >= 27 && g.k <= 30).length;
  if (dragonSets === 3) addY("daisangen");
  if (windSets === 4) addY("daisuushii");
  else if (windSets === 3 && pair.k >= 27 && pair.k <= 30) addY("shousuushii");
  if (concealedSets === 4) addY("suuankou");
  if (kinds.every((k) => k >= 27)) addY("tsuuiisou");
  if (kinds.every((k) => k < 27 && (k % 9 === 0 || k % 9 === 8))) addY("chinroutou");
  if (kans === 4) addY("suukantsu");
  const green = new Set([19, 20, 21, 23, 25, 32]);
  if (kinds.every((k) => green.has(k))) addY("ryuuiisou");
  if (closed && ctx.melds.length === 0) {
    const cc = toCounts(ctx.concealed);
    const s = Math.floor(kind(ctx.concealed[0]!) / 9);
    if (kinds.every((k) => k < 27 && Math.floor(k / 9) === s)) {
      const need = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      if (need.every((n, i) => cc[s * 9 + i]! >= n)) addY("chuuren");
    }
  }
  if (ym > 0) return finish(ymList, 0, ym);

  const yaku = [...situational];
  const add = (id: string, han: number) => yaku.push({ id, han });
  // Fu
  let fu = 20;
  const pinfuShape = closed && runs.length === 4 && !yakuhaiPair(pair.k) && wait === "ryanmen";
  if (pinfuShape) add("pinfu", 1);
  if (kinds.every((k) => !isTermHonor(k))) add("tanyao", 1);
  for (const g of sets) {
    if (g.k === 31) add("haku", 1);
    if (g.k === 32) add("hatsu", 1);
    if (g.k === 33) add("chun", 1);
    if (g.k === seatK) add("seat-wind", 1);
    if (everyone.includes(g.k)) add(g.k === roundK ? "round-wind" : yakuhaiId(g.k), 1);
  }
  if (closed) {
    const runKeys = runs.map((r) => r.k).sort((a, b) => a - b);
    let peiko = 0;
    const used = new Set<number>();
    for (let i = 0; i < runKeys.length; i++) {
      if (used.has(i)) continue;
      for (let j = i + 1; j < runKeys.length; j++) {
        if (!used.has(j) && runKeys[i] === runKeys[j]) {
          used.add(i), used.add(j), peiko++;
          break;
        }
      }
    }
    if (peiko === 2) add("ryanpeikou", 3);
    else if (peiko === 1) add("iipeikou", 1);
  }
  const hanFor = (closedHan: number) => (closed ? closedHan : closedHan - 1);
  // Ittsuu, sanshoku
  for (let s = 0; s < 3; s++) if ([0, 3, 6].every((o) => runs.some((r) => r.k === s * 9 + o))) add("ittsuu", hanFor(2));
  for (let n = 0; n < 7; n++) if ([0, 1, 2].every((s) => runs.some((r) => r.k === s * 9 + n))) add("sanshoku", hanFor(2));
  for (let n = 0; n < 9; n++) if ([0, 1, 2].every((s) => sets.some((g) => g.k === s * 9 + n))) add("sanshoku-doukou", 2);
  if (sets.length === 4) add("toitoi", 2);
  if (concealedSets === 3) add("sanankou", 2);
  if (kans === 3) add("sankantsu", 2);
  if (dragonSets === 2 && pair.k >= 31) add("shousangen", 2);
  const allTH = kinds.every(isTermHonor);
  if (allTH) add("honroutou", 2);
  else {
    const everyGroupHasTH = groups.every((g) => groupKinds(g).some(isTermHonor));
    if (everyGroupHasTH && runs.length > 0) {
      if (kinds.some(isHonorK)) add("chanta", hanFor(2));
      else add("junchan", hanFor(3));
    }
  }
  yaku.push(...flushYaku(kinds, closed));

  // Fu
  const parts: FuPart[] = [];
  if (pinfuShape && ctx.tsumo) {
    fu = 20;
    parts.push({ id: "pinfu-tsumo", fu: 20 });
  } else {
    parts.push({ id: "base", fu: 20 });
    if (closed && !ctx.tsumo) (fu += 10), parts.push({ id: "closed-ron", fu: 10 });
    if (ctx.tsumo && !pinfuShape) (fu += 2), parts.push({ id: "tsumo", fu: 2 });
    for (const g of sets) {
      let f = isTermHonor(g.k) ? 4 : 2;
      if (!g.open) f *= 2;
      if (g.kan) f *= 4;
      fu += f;
      parts.push({ id: "set", fu: f, k: g.k, open: g.open, kan: g.kan });
    }
    if (pair.k >= 31) (fu += 2), parts.push({ id: "pair", fu: 2, k: pair.k, why: "dragon" });
    if (pair.k === seatK) (fu += 2), parts.push({ id: "pair", fu: 2, k: pair.k, why: "seat" });
    if (everyone.includes(pair.k)) (fu += 2), parts.push({ id: "pair", fu: 2, k: pair.k, why: pair.k === roundK ? "round" : "yakuhai" });
    if (wait === "kanchan" || wait === "penchan" || wait === "tanki") (fu += 2), parts.push({ id: "wait", fu: 2, wait });
    const raw = fu;
    fu = Math.ceil(fu / 10) * 10;
    if (fu === 20) {
      fu = 30; // open pinfu shape
      parts.push({ id: "open-pinfu", fu: 10 });
    } else if (fu > raw) parts.push({ id: "round-up", fu: fu - raw });
  }
  finish(yaku, fu, 0, parts);
}

/** Value of each winning tile of a 13-tile (3n+1) tenpai hand, ron and tsumo. */
export function waitValues(
  ctx: Omit<WinContext, "concealed" | "winTile" | "tsumo">,
  concealed13: Tile[],
): { tile: Tile; ron: HandValue | null; tsumo: HandValue | null }[] {
  const out: { tile: Tile; ron: HandValue | null; tsumo: HandValue | null }[] = [];
  const counts = toCounts(concealed13);
  for (let k = 0; k < 34; k++) {
    if (counts[k]! >= 4) continue;
    const t = fromKind(k);
    const concealed = [...concealed13, t];
    const ron = handValue({ ...ctx, concealed, winTile: t, tsumo: false });
    const tsumo = handValue({ ...ctx, concealed, winTile: t, tsumo: true });
    if (ron || tsumo || isCompleteShape(concealed, ctx.melds.length)) out.push({ tile: t, ron, tsumo });
  }
  return out;
}

function isCompleteShape(concealed: Tile[], melds: number): boolean {
  const c = toCounts(concealed);
  if (decompose(c).some((d) => d.length - 1 + melds === 4)) return true;
  if (melds === 0 && c.filter((n) => n === 2).length === 7) return true;
  const th = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  return melds === 0 && th.every((k) => c[k]! >= 1) && concealed.length === 14 && th.reduce((n, k) => n + c[k]!, 0) === 14;
}
