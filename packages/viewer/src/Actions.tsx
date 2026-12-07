/**
 * The reviewed player's actions in the current round: "draw 4p discard 9m", "draw 2s riichi discard 5m", "pon E
 * discard 1p", "tsumo 3m", "ron 7p", "passed pon on 3p", each badged with its shanten change. Opens from the step id;
 * picking one jumps to its decision (the discard, call, kan, win, or the passed discard).
 */
import { actionAt, playerActions, tenpaiNote, type ActionPart, type GameLog, type PlayerAction, type Step } from "@kai/engine";
import { useEffect, useRef, useState } from "preact/hooks";
import { seatName } from "./describe.ts";
import { T } from "./tiles.tsx";

export const shantenName = (n: number) => (n < 0 ? "complete" : n === 0 ? "tenpai" : `${n} shanten`);

export function ShantenBadge({ a }: { a: PlayerAction }) {
  if (a.shantenBefore === undefined || a.shantenAfter === undefined || a.shantenBefore === a.shantenAfter) return null;
  const better = a.shantenAfter < a.shantenBefore;
  return (
    <span class={`sbadge ${better ? "better" : "worse"}`} title="Shanten of the hand at the start of the turn → after the discard">
      {shantenName(a.shantenBefore)} → {shantenName(a.shantenAfter)}
    </span>
  );
}

export function TenpaiTag({ a }: { a: PlayerAction }) {
  const n = tenpaiNote(a);
  if (!n) return null;
  return n === "tenpai" ? (
    <span class="ttag reached" title="This turn made the hand tenpai">tenpai</span>
  ) : (
    <span class="ttag declined" title={`Another cut would have been tenpai; this one left ${shantenName(a.shantenAfter!)}`}>tenpai declined</span>
  );
}

function Parts({ parts }: { parts: ActionPart[] }) {
  return (
    <span class="parts">
      {parts.map((p, i) =>
        p.verb === "pass" ? (
          <span key={i} class="part passed" title="Another player's discard they could have called; they passed">
            passed {p.options!.join("/")} on
            {p.tile !== undefined ? <T t={p.tile} /> : null}
          </span>
        ) : (
          <span key={i} class="part">
            {p.verb}
            {p.tile !== undefined ? <T t={p.tile} /> : null}
          </span>
        ),
      )}
    </span>
  );
}

/** The shanten badge for the event line, on the discard that ends one of the reviewed player's turns. */
export function StepBadge({ steps, step, pov }: { steps: Step[]; step: Step; pov: number }) {
  if (step.seat !== pov || step.kind !== "discard") return null;
  const a = actionAt(steps, step.index, pov);
  return a ? (
    <>
      <ShantenBadge a={a} />
      <TenpaiTag a={a} />
    </>
  ) : null;
}

export function ActionMenu({ log, steps, step, pov, go }: { log: GameLog; steps: Step[]; step: Step; pov: number; go: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("mousedown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("mousedown", close);
      removeEventListener("keydown", close);
    };
  }, [open]);
  const actions = open ? playerActions(steps, step.roundIndex, pov) : [];
  // The action holding this step, or else the last one before it.
  const current = actions.findIndex((a) => a.steps.includes(step.index));
  const before = current >= 0 ? current : actions.filter((a) => a.steps[0]! < step.index).length - 1;
  return (
    <span class="actmenu" ref={box}>
      <button class="stepid" onClick={() => setOpen(!open)} title={`${seatName(log, pov)}'s actions this round`}>
        {step.id} ▾
      </button>
      {open ? (
        <div class="actlist" role="menu">
          <div class="acthead">
            {seatName(log, pov)}'s actions this round
          </div>
          {actions.length === 0 ? <div class="quiet">None yet.</div> : null}
          {actions.map((a, i) => (
            <button
              key={i}
              role="menuitem"
              class={`act ${i === current ? "cur" : i === before && current < 0 ? "near" : ""}`}
              onClick={() => {
                go(a.decision);
                setOpen(false);
              }}
            >
              <span class="turn">{a.parts[0]!.verb === "pass" ? "" : `T${a.turn}`}</span>
              <Parts parts={a.parts} />
              <span class="badges">
                <ShantenBadge a={a} />
                <TenpaiTag a={a} />
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}
