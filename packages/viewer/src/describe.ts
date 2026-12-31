import { formatTiles, isFlower, type GameLog, type Step, type Tenhou6Block } from "@kai/engine";
import { m } from "./i18n.ts";
import { longName } from "./tiles.tsx";

export const seatName = (log: GameLog, seat: number) => log.names[seat] || m.seat(seat);

/** Points as shown; unknown (a partial kai-log) as a dash. */
export const fmtPoints = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en-US") : "—");

const DRAW_KEYS: Record<string, string> = {
  流局: "exhaustive",
  exhaustive: "exhaustive",
  全員聴牌: "allTenpai",
  全員不聴: "noneTenpai",
  流し満貫: "nagashi",
  nm: "nagashi",
  九種九牌: "nine",
  yao9: "nine",
  四風連打: "winds",
  kaze4: "winds",
  四家立直: "riichi4",
  reach4: "riichi4",
  四槓散了: "kan4",
  kan4: "kan4",
  三家和了: "ron3",
  ron3: "ron3",
};
const EXHAUSTIVE = new Set(["exhaustive", "allTenpai", "noneTenpai", "nagashi"]);
/** A known draw's name; undefined for any other reason (a chombo in a tenhou.net/6 log, say: the table's own words). */
export const drawName = (reason: string): string | undefined => {
  const k = DRAW_KEYS[reason];
  return k ? m.draws_[k] : undefined;
};

/** A round's label: "E2-1" in English, "東2局 1本場" in Japanese. */
export function roundLabel(log: GameLog, ri: number): string {
  const r = log.rounds[ri]!;
  return m.round(r.round, r.honba);
}

/** Why a game can't be copied as a tenhou.net/6 log, one reason per line. */
export function describeBlocks(log: GameLog, blocks: Tenhou6Block[]): string {
  const line = (b: Tenhou6Block) => `${roundLabel(log, b.round)}${m.colon}${m.t6Why[b.why](b.seat === undefined ? "" : seatName(log, b.seat))}`;
  return [m.t6Blocked, ...blocks.map(line)].join("\n");
}

/** One line saying what happens at a step. */
export function describeStep(log: GameLog, step: Step): string {
  const who = step.seat !== undefined ? seatName(log, step.seat) : "";
  const t = step.tile !== undefined ? longName(step.tile) : "";
  const e = step.event;
  switch (step.kind) {
    case "start":
      return m.starts(roundLabel(log, step.roundIndex), seatName(log, step.state.dealer));
    case "draw":
      return m.draws(who, t, Boolean(step.state.drawn?.rinshan));
    case "riichi":
      return m.declaresRiichi(who, step.callout === "OpenRiichi");
    case "discard":
      return m.discards(who, t, e?.type === "discard" && Boolean(e.tsumogiri), e?.type === "discard" && Boolean(e.riichi));
    case "call":
      return m.calls(who, step.callout ?? "", t);
    case "kan":
      return m.kan(who, e?.type === "kan" && e.kind === "ankan", t);
    case "kita":
      return isFlower(step.tile) ? m.flower(who) : m.kita(who);
    case "win":
      return `${who}: ${m.callout(step.callout ?? "")}!`;
    case "result":
      return m.wins(who);
    case "ryuukyoku": {
      // An exhaustive draw "ends in a draw"; an abort or a reason the log writes out reads like the result card.
      const reason = e?.type === "ryuukyoku" ? e.reason : "";
      return EXHAUSTIVE.has(DRAW_KEYS[reason] ?? "") ? m.drawEnds : (drawName(reason) ?? reason);
    }
    case "show":
      return m.shows(who, e?.type === "show" ? formatTiles(e.tiles) : "");
    case "deadHand":
      return m.deadHandRuled(who, e?.type === "deadHand" ? e.why : "");
    case "penalty":
      if (e?.type === "penalty" && e.text) return e.text;
      return m.penalty(who, e?.type === "penalty" ? e.why : "");
    case "end":
      return m.logEnds;
  }
}
