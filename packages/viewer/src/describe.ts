import { formatTiles, type GameLog, type Step } from "@kai/engine";
import { m } from "./i18n.ts";
import { longName } from "./tiles.tsx";

export const seatName = (log: GameLog, seat: number) => log.names[seat] || m.seat(seat);

/** Points as shown; unknown (a partial kai-log) as a dash. */
export const fmtPoints = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en-US") : "—");

/** A round's label: "E2-1" in English, "東2局 1本場" in Japanese. */
export function roundLabel(log: GameLog, ri: number): string {
  const r = log.rounds[ri]!;
  return m.round(r.round, r.honba);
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
      return m.kita(who);
    case "win":
      return `${who}: ${m.callout(step.callout ?? "")}!`;
    case "result":
      return m.wins(who);
    case "ryuukyoku":
      return m.drawEnds;
    case "show":
      return m.shows(who, e?.type === "show" ? formatTiles(e.tiles) : "");
    case "deadHand":
      return m.deadHandRuled(who, e?.type === "deadHand" ? e.why : "");
    case "penalty":
      return m.penalty(who, e?.type === "penalty" ? e.why : "");
    case "end":
      return m.logEnds;
  }
}
