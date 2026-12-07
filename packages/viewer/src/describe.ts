import { roundName, type GameLog, type Step } from "@kai/engine";
import { longName } from "./tiles.tsx";

export const seatName = (log: GameLog, seat: number) => log.names[seat] || `Seat ${seat + 1}`;

export function roundLabel(log: GameLog, ri: number): string {
  const r = log.rounds[ri]!;
  return `${roundName(r.round)}-${r.honba}`;
}

/** One line saying what happens at a step. */
export function describeStep(log: GameLog, step: Step): string {
  const who = step.seat !== undefined ? seatName(log, step.seat) : "";
  const t = step.tile !== undefined ? longName(step.tile) : "";
  const e = step.event;
  switch (step.kind) {
    case "start":
      return `${roundLabel(log, step.roundIndex)} starts; ${seatName(log, step.state.dealer)} deals`;
    case "draw":
      return `${who} draws ${t}${step.state.drawn?.rinshan ? " (replacement)" : ""}`;
    case "riichi":
      return `${who} declares riichi`;
    case "discard":
      return `${who} discards ${t}${e?.type === "discard" && e.tsumogiri ? " (tsumogiri)" : ""}${e?.type === "discard" && e.riichi ? " for riichi" : ""}`;
    case "call":
      return `${who} calls ${step.callout?.toLowerCase()} on ${t}`;
    case "kan":
      return `${who} declares ${e?.type === "kan" && e.kind === "ankan" ? "a closed" : "an added"} kan of ${t}`;
    case "kita":
      return `${who} sets aside North (kita)`;
    case "win":
      return `${who}: ${step.callout}!`;
    case "result":
      return `${who} wins`;
    case "ryuukyoku":
      return "The round ends in a draw";
  }
}
