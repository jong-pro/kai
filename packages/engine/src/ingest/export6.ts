/**
 * GameLog → tenhou.net/6 JSON, for the Share popup's copy button (docs/design/reviewer.md, "Copy as a tenhou.net/6
 * log"; D-038). The format can't hold everything Kai can: `exportTenhou6` returns the reasons instead of a log that
 * would be wrong. Open riichi is written as a plain riichi.
 *
 * 3-player games are padded to four seats with an empty north, as in tensoul (Equim-chan, MIT).
 */
import { honbaPoints, type Event, type GameLog, type Round } from "../log.ts";
import { handCountIssue, initialState, apply, type TableState } from "../replay.ts";
import { chiitoiShanten, kokushiShanten, shanten, standardShanten } from "../shanten.ts";
import { isFlower, isRed, kind, POCCHI, toCounts, UNKNOWN, type Tile } from "../tiles.ts";
import { YAKU, yakuhaiJa } from "../yaku.ts";
import { scoreName } from "./majsoul.ts";
import { parseTenhou6, type Tenhou6 } from "./tenhou6.ts";

export type Tenhou6BlockWhy =
  /** A tile nobody saw. */
  | "unknown"
  /** Flowers, which Tenhou has no tile for. */
  | "flower"
  /** A win on the shiro pocchi as a wild card. */
  | "pocchi"
  | "shouhai"
  | "taahai"
  /** Riichi, or a win, on seven pairs that counts four of a kind as two of them. */
  | "chiitoi-riichi"
  | "chiitoi-win"
  /** A dead hand, or a penalty that doesn't end the hand. */
  | "ruling"
  | "scores"
  | "unfinished"
  /** Out-of-turn play, or anything else that doesn't read back the same. */
  | "order";

export interface Tenhou6Block {
  why: Tenhou6BlockWhy;
  /** Index into `log.rounds`. */
  round: number;
  seat?: number;
}

export type Tenhou6Export = { json: Tenhou6; blocks?: undefined } | { json?: undefined; blocks: Tenhou6Block[] };

/** The log as tenhou.net/6 JSON, or why it can't be one (the first case of each reason). `raw`: the JSON it was read
 * from, when it already was one; it is kept as it is, apart from the players' names and open riichi. */
export function exportTenhou6(log: GameLog, raw?: Tenhou6, title = log.title ?? ""): Tenhou6Export {
  const found = new Map<Tenhou6BlockWhy, Tenhou6Block>();
  const block = (why: Tenhou6BlockWhy, round: number, seat?: number) => {
    if (!found.has(why)) found.set(why, { why, round, ...(seat === undefined ? {} : { seat }) });
  };
  log.rounds.forEach((_, i) => checkRound(log, i, (why, seat) => block(why, i, seat)));
  if (found.size) return { blocks: [...found.values()] };
  if (raw) return { json: flatten(raw, log.names) };

  const json = write({ ...log, rounds: log.rounds.map(plainRound) }, title);
  try {
    const back = parseTenhou6(json);
    log.rounds.forEach((r, i) => {
      if (gist(r) !== gist(back.rounds[i]!)) block("order", i);
    });
  } catch {
    // Reading stops at the first bad hand: find it.
    const bad = json.log.findIndex((k) => {
      try {
        return !parseTenhou6({ ...json, log: [k] });
      } catch {
        return true;
      }
    });
    block("order", Math.max(0, bad));
  }
  return found.size ? { blocks: [...found.values()] } : { json };
}

// ---- what the format can't hold ----

function checkRound(log: GameLog, ri: number, block: (why: Tenhou6BlockWhy, seat?: number) => void): void {
  const r = log.rounds[ri]!;
  if (!r.scores.every(Number.isFinite)) block("scores");
  if (!r.doraIndicators.length || r.doraIndicators.includes(UNKNOWN)) block("unknown");
  if (r.doraIndicators.some(isFlower)) block("flower");
  const s = initialState(log, ri);
  const check = () => {
    for (let seat = 0; seat < log.players; seat++) {
      if (s.hands[seat]!.includes(UNKNOWN)) block("unknown", seat);
      if (s.hands[seat]!.some(isFlower)) block("flower");
      const issue = handCountIssue(s, seat);
      if (issue) block(issue.kind, seat);
    }
  };
  check();
  let last: { seat: number; tile: Tile } | undefined;
  for (const [i, e] of r.events.entries()) {
    if (tilesOf(e).includes(UNKNOWN) || (e.type === "discard" && e.tsumogiri === null)) block("unknown", "seat" in e ? e.seat : undefined);
    if (tilesOf(e).some(isFlower)) block("flower");
    if (e.type === "deadHand" || (e.type === "penalty" && !(e.ends && i === r.events.length - 1))) block("ruling", e.seat);
    if (e.type === "agari" && wildWin(s, e)) block("pocchi", e.seat);
    if (e.type === "agari" && fourCopyWin(s, e, last?.tile)) block("chiitoi-win", e.seat);
    apply(s, e);
    if (e.type === "discard") last = e;
    if (e.type === "kan") last = { seat: e.seat, tile: e.added ?? e.tiles[0]! };
    if (e.type === "discard" && e.riichi && fourCopyTenpai(s, e.seat)) block("chiitoi-riichi", e.seat);
    check();
  }
  const end = r.events.at(-1);
  if (!end || !(end.type === "agari" || end.type === "ryuukyoku" || (end.type === "penalty" && end.ends))) block("unfinished");
}

function tilesOf(e: Event): Tile[] {
  switch (e.type) {
    case "draw":
    case "discard":
    case "kita":
      return [e.tile];
    case "call":
      return [e.called, ...e.own];
    case "kan":
      return e.tiles;
    case "dora":
      return [e.indicator];
    case "agari":
      return [...(e.winTile === undefined ? [] : [e.winTile]), ...(e.uraIndicators ?? [])];
    default:
      return [];
  }
}

/** Tenhou has no shiro pocchi: it is written as the White it stands in for. */
const plainTile = (t: Tile): Tile => (t === POCCHI ? 45 : t);

/** A tsumo on the shiro pocchi that isn't a complete hand with a White. */
function wildWin(s: TableState, e: Extract<Event, { type: "agari" }>): boolean {
  if (e.seat !== e.from || s.drawn?.seat !== e.seat || s.drawn.tile !== POCCHI || !s.riichi[e.seat]) return false;
  return shanten(toCounts(s.hands[e.seat]!), s.melds[e.seat]!.filter((m) => m.kind !== "kita").length).shanten >= 0;
}

const pairs = (c: number[]) => c.reduce((n, x) => n + Math.floor(x / 2), 0);

/** Tenpai only if four of a kind counts as two pairs. */
function fourCopyTenpai(s: TableState, seat: number): boolean {
  if (s.melds[seat]!.some((m) => m.kind !== "kita") || s.hands[seat]!.length !== 13) return false;
  const c = toCounts(s.hands[seat]!);
  return pairs(c) === 6 && standardShanten(c) > 0 && chiitoiShanten(c) > 0 && kokushiShanten(c) > 0;
}

/** Seven pairs with four of a kind among them, unless the hand also wins as four sets and a pair. */
function fourCopyWin(s: TableState, e: Extract<Event, { type: "agari" }>, lastTile?: Tile): boolean {
  if (s.melds[e.seat]!.some((m) => m.kind !== "kita")) return false;
  const win = e.seat === e.from ? undefined : (e.winTile ?? lastTile);
  const c = toCounts([...s.hands[e.seat]!, ...(win === undefined ? [] : [win])]);
  if (pairs(c) !== 7 || !c.includes(4)) return false;
  return standardShanten(c) >= 0 || Boolean(e.yaku?.some((y) => y.id === "chiitoitsu"));
}

/** A hand's play as text, leaving out what the format doesn't carry (when a dora is flipped, the winning tile). */
function gist(r: Round): string {
  const sorted = (t: Tile[]) => t.map(plainTile).sort((a, b) => a - b);
  const events = r.events.flatMap((e): unknown[] => {
    switch (e.type) {
      case "draw":
      case "kita":
        return [[e.type, e.seat, plainTile(e.tile)]];
      case "discard":
        return [[e.type, e.seat, plainTile(e.tile), e.tsumogiri, e.riichi]];
      case "call":
        return [[e.kind, e.seat, plainTile(e.called), sorted(e.own), e.from]];
      case "kan":
        return [[e.kind, e.seat, sorted(e.tiles)]];
      case "agari":
        return [[e.type, e.seat, e.from, e.deltas]];
      case "ryuukyoku":
      case "penalty":
        return [["end", e.deltas]];
      default:
        return [];
    }
  });
  return JSON.stringify([r.round, r.honba, r.sticks, r.dealer, r.scores, r.haipai.map(sorted), events]);
}

// ---- writing ----

const DRAWS: Record<string, string> = {
  exhaustive: "流局", yao9: "九種九牌", kaze4: "四風連打", reach4: "四家立直", kan4: "四槓散了", ron3: "三家和了", nm: "流し満貫",
};
const WINDS = ["東", "南", "西", "北"];

function write(log: GameLog, title: string): Tenhou6 {
  const [m, p, s] = log.akaCounts ?? (log.aka ? [log.players === 3 ? 0 : 1, 1, 1] : [0, 0, 0]);
  const disp = `${log.players === 3 ? "三" : ""}${log.length === "east" ? "東" : "南"}喰${log.aka ? "赤" : ""}`;
  return {
    title: [title, log.source.date ?? ""],
    name: Array.from({ length: 4 }, (_, i) => log.names[i] ?? ""),
    rule: { disp, aka: log.aka ? 1 : 0, aka51: m, aka52: p, aka53: s },
    ...(log.source.id ? { ref: log.source.id } : {}),
    log: log.rounds.map((r) => writeRound(log, r)),
  };
}

/** The round with the shiro pocchi as a White. */
function plainRound(r: Round): Round {
  const all = (t: Tile[]) => t.map(plainTile);
  return {
    ...r,
    doraIndicators: all(r.doraIndicators),
    haipai: r.haipai.map(all),
    events: r.events.map((e): Event => {
      switch (e.type) {
        case "draw":
        case "discard":
          return { ...e, tile: plainTile(e.tile) };
        case "call":
          return { ...e, called: plainTile(e.called), own: all(e.own) };
        case "kan":
          return { ...e, tiles: all(e.tiles), ...(e.added === undefined ? {} : { added: plainTile(e.added) }) };
        case "dora":
          return { ...e, indicator: plainTile(e.indicator) };
        case "agari":
          return e.uraIndicators ? { ...e, uraIndicators: all(e.uraIndicators) } : e;
        default:
          return e;
      }
    }),
  };
}

function writeRound(log: GameLog, r: Round): unknown[] {
  const seats = [0, 1, 2, 3];
  const draws: (number | string)[][] = [[], [], [], []];
  const discards: (number | string)[][] = [[], [], [], []];
  const doras = [...r.doraIndicators];
  let ura: Tile[] = [];
  let result: unknown[] = [];
  const pons: { seat: number; called: Tile; own: Tile[]; at: number }[] = [];
  /** The called tile, marked with its letter, sits where its giver does: left, across, right. */
  const call = (letter: string, called: string, own: Tile[], at: number) => [...own.slice(0, at), letter + called, ...own.slice(at)].join("");

  for (const e of r.events) {
    switch (e.type) {
      case "draw":
        draws[e.seat]!.push(e.tile);
        break;
      case "discard": {
        const code = e.tsumogiri ? 60 : e.tile;
        discards[e.seat]!.push(e.riichi ? `r${code}` : code);
        break;
      }
      case "call": {
        const at = (e.seat - e.from + 3) % 4; // 0 left, 1 across, 2 right; sanma's empty north counts
        if (e.kind === "chi") draws[e.seat]!.push(call("c", String(e.called), e.own, at));
        else if (e.kind === "pon") {
          pons.push({ seat: e.seat, called: e.called, own: e.own, at });
          draws[e.seat]!.push(call("p", String(e.called), e.own, at));
        } else {
          draws[e.seat]!.push(call("m", String(e.called), e.own, at === 2 ? 3 : at));
          discards[e.seat]!.push(0);
        }
        break;
      }
      case "kan":
        if (e.kind === "ankan") {
          const t = [...e.tiles].sort((a, b) => Number(isRed(b)) - Number(isRed(a)));
          discards[e.seat]!.push(call("a", String(t[3]), t.slice(0, 3), 3));
        } else {
          const pon = pons.find((x) => x.seat === e.seat && kind(x.called) === kind(e.added!));
          if (pon) discards[e.seat]!.push(call("k", `${e.added}${pon.called}`, pon.own, pon.at));
        }
        break;
      case "kita":
        discards[e.seat]!.push(`f${e.tile}`);
        break;
      case "dora":
        doras.push(e.indicator);
        break;
      case "agari":
        if ((e.uraIndicators?.length ?? 0) > ura.length) ura = [...e.uraIndicators!];
        result = [...(result.length ? result : ["和了"]), pad(e.deltas), winDetail(log, r, e, result.length === 0)];
        break;
      case "ryuukyoku":
        result = [DRAWS[e.reason] ?? e.reason, ...(e.deltas.some((d) => d !== 0) || e.reason === "exhaustive" ? [pad(e.deltas)] : [])];
        break;
      case "penalty": // one that ends the hand: the table's words as the reason (docs/kai-log.md)
        result = [e.text || e.why || "チョンボ", pad(e.deltas)];
        break;
    }
  }
  const hand = (seat: number) => [...(r.haipai[seat] ?? [])].sort((a, b) => kind(a) - kind(b) || a - b);
  return [[r.round, r.honba, r.sticks], pad(r.scores), doras, ura, ...seats.flatMap((x) => [hand(x), draws[x], discards[x]]), result];
}

const pad = (x: number[]) => [...x, 0].slice(0, 4);

/** [winner, from, liable, "30符3飜3900点", "立直(1飜)", …]. */
function winDetail(log: GameLog, r: Round, e: Extract<Event, { type: "agari" }>, first: boolean): unknown[] {
  const n = log.players;
  const oya = e.seat === r.dealer;
  const hb = honbaPoints(log);
  let points = "";
  /** The value as a non-dealer's win, which names it (満貫 …). */
  let base = 0;
  if (e.from !== e.seat) {
    const ron = e.points ?? -e.deltas[e.from]! - (first ? hb.ron * r.honba : 0);
    points = `${ron}点`;
    base = oya ? ron / 1.5 : ron;
  } else {
    const pays = (seat: number) => -e.deltas[seat]! - hb.tsumo * r.honba;
    const others = Array.from({ length: n }, (_, x) => x).filter((x) => x !== e.seat);
    let ko = pays(others.find((x) => x !== r.dealer)!);
    let fromOya = oya ? 0 : pays(r.dealer);
    // One player paying for all (pao) hides the shares: work them out from the total.
    if (others.some((x) => e.deltas[x]! >= 0) && e.points !== undefined) {
      ko = Math.ceil(e.points / (oya ? n - 1 : n) / 100) * 100;
      fromOya = oya ? 0 : e.points - (n - 2) * ko;
    }
    points = oya ? `${ko}点∀` : `${ko}-${fromOya}点`;
    base = 2 * ko + fromOya;
  }

  // Open riichi becomes riichi, keeping its han so they still add up to the score.
  const yaku = (e.yaku ?? []).map((y) => ({ ...y }));
  const open = yaku.findIndex((y) => y.id === "open-riichi");
  if (open >= 0) {
    const plain = yaku.find((y) => y.id === "riichi" || y.id === "double-riichi");
    if (plain) {
      plain.han += yaku[open]!.han;
      yaku.splice(open, 1);
    } else yaku[open]!.id = "riichi";
  }
  const name = (id: string) =>
    id === "seat-wind" ? `自風 ${WINDS[(e.seat - r.dealer + n) % n]}`
    : id === "round-wind" ? `場風 ${WINDS[Math.floor(r.round / 4) % 4]}`
    : id.startsWith("yakuhai:") ? yakuhaiJa(id)
    : (YAKU.find((y) => y.id === id)?.ja[0] ?? id.replace(/^ja:/, ""));
  const yakuman = yaku.some((y) => y.han >= 13);
  // Logs often leave the fu (or the han) of a mangan or better out; the points name those.
  const known = yakuman || base >= 8000 || (e.han !== undefined && e.fu !== undefined);
  const score = known ? scoreName(base, yakuman ? 0 : (e.han ?? 5), e.fu ?? 70) : "";
  return [e.seat, e.from, e.seat, score + points, ...yaku.map((y) => `${name(y.id)}(${y.han >= 13 ? "役満" : `${y.han}飜`})`)];
}

/** A tenhou.net/6 log without Kai's open riichi, under the review's names. */
function flatten(raw: Tenhou6, names: string[]): Tenhou6 {
  const { kai: _, ...rest } = raw;
  const plain = (x: unknown): unknown => (Array.isArray(x) ? x.map(plain) : typeof x === "string" ? x.replace(/^オープン立直(?=\()/, "立直") : x);
  return {
    ...rest,
    ...(raw.name || names.length ? { name: Array.from({ length: Math.max(raw.name?.length ?? 0, names.length) }, (_, i) => names[i] ?? raw.name?.[i] ?? "") } : {}),
    log: raw.log.map((k) => [...k.slice(0, -1), plain(k.at(-1))]),
  };
}
