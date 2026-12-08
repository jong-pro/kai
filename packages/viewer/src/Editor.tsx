/** Edit mode: one note's size, text, preferred play and widgets. Changes apply at once (and autosave). */
import { decisionState, findStep, isDecisionOf, kind, tileName, type GameLog, type Step } from "@kai/engine";
import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { seatName } from "./describe.ts";
import { NOTE_KINDS, PREFERRED_ACTIONS, type Annotation, type PreferredAction, type Widget } from "./review.ts";
import { kindLabel } from "./Note.tsx";
import { m } from "./i18n.ts";
import { T, parseTileName } from "./tiles.tsx";
import { WIDGET_KINDS } from "./widgets.tsx";

interface Props {
  note: Annotation;
  log: GameLog;
  step: Step;
  steps: Step[];
  actor: number;
  /** The reviewed seat: notes may only sit on its moves. */
  pov: number;
  /** This note sits on a step that isn't the reviewed player's move. */
  offMove: boolean;
  onSave: (n: Annotation) => void;
  onDelete: () => void;
  renderNote: (n: Annotation) => JSX.Element;
}

export function Editor({ note, log, step, steps, actor, pov, offMove, onSave, onDelete, renderNote }: Props) {
  const [moveTo, setMoveTo] = useState(note.step);
  const set = (patch: Partial<Annotation>) => onSave({ ...note, ...patch });
  // Distinct tiles in the acting hand, for the preferred-cut picker.
  const hand = [...decisionState(steps, step.index).hands[actor]!].sort((a, b) => kind(a) - kind(b) || a - b);
  const choices = hand.filter((t, i) => i === 0 || tileName(t) !== tileName(hand[i - 1]!));
  const prefTile = note.preferred?.tile;
  const setPref = (p: Annotation["preferred"]) => set({ preferred: p && (p.tile || p.action) ? p : undefined });
  const has = (k: Widget["kind"]) => note.widgets.find((w) => w.kind === k);
  const toggleWidget = (k: Widget["kind"]) =>
    set({ widgets: has(k) ? note.widgets.filter((w) => w.kind !== k) : [...note.widgets, { kind: k } as Widget] });
  const danger = has("danger") as Extract<Widget, { kind: "danger" }> | undefined;
  const opponents = Array.from({ length: log.players }, (_, i) => i).filter((i) => i !== actor);
  const target = steps[findStep(steps, moveTo)];
  const moveOk = !!target && isDecisionOf(target, pov);

  return (
    <div class="editor">
      {offMove ? (
        <p class="error">{m.offMove(seatName(log, pov))}</p>
      ) : null}
      <div class="erow kinds">
        {NOTE_KINDS.map((k) => (
          <label key={k} class={`kind k-${k} ${note.kind === k ? "on" : ""}`}>
            <input type="radio" name={`kind-${note.id}`} checked={note.kind === k} onChange={() => set({ kind: k })} />
            {kindLabel(k)}
          </label>
        ))}
        <span class="spacer" />
        <button class="danger-btn" onClick={() => confirm(m.deleteNote) && onDelete()}>
          {m.delete}
        </button>
      </div>
      <textarea
        rows={5}
        value={note.text}
        placeholder={m.notePh}
        onInput={(e) => set({ text: e.currentTarget.value })}
      />
      <div class="erow">
        <span class="elabel">{m.preferred}</span>
        <span class="prefpick">
          {choices.map((t, i) => (
            <button
              key={i}
              class={`tilebtn ${prefTile === tileName(t) ? "on" : ""}`}
              title={m.preferCut(tileName(t))}
              onClick={() => setPref({ ...note.preferred, tile: prefTile === tileName(t) ? undefined : tileName(t) })}
            >
              <T t={t} />
            </button>
          ))}
        </span>
        <select
          value={note.preferred?.action ?? ""}
          onChange={(e) => setPref({ ...note.preferred, action: (e.currentTarget.value || undefined) as PreferredAction | undefined })}
        >
          <option value="">{m.noAction}</option>
          {PREFERRED_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {m.actions[a]}
            </option>
          ))}
        </select>
        {prefTile && parseTileName(prefTile) === undefined ? <span class="error">{m.unknownTile(prefTile)}</span> : null}
      </div>
      <div class="erow">
        <span class="elabel">{m.widgets}</span>
        {WIDGET_KINDS.map((k) => (
          <label key={k}>
            <input type="checkbox" checked={!!has(k)} onChange={() => toggleWidget(k)} /> {m.widgetNames[k]}
          </label>
        ))}
      </div>
      {danger ? (
        <div class="erow">
          <span class="elabel">{m.dangerVs}</span>
          {opponents.map((o) => {
            const on = danger.against?.includes(o) ?? false;
            return (
              <label key={o}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    const next = on ? (danger.against ?? []).filter((x) => x !== o) : [...(danger.against ?? []), o].sort();
                    set({ widgets: note.widgets.map((w) => (w.kind === "danger" ? { kind: "danger", against: next.length ? next : undefined } : w)) });
                  }}
                />{" "}
                {seatName(log, o)}
              </label>
            );
          })}
          <span class="dim">{m.dangerDefault}</span>
        </div>
      ) : null}
      <div class="erow">
        <span class="elabel">{m.step}</span>
        <input class="stepin" value={moveTo} onInput={(e) => setMoveTo(e.currentTarget.value.trim())} />
        <button disabled={!moveOk || moveTo === note.step} onClick={() => set({ step: moveTo })}>
          {m.moveNote}
        </button>
        {!target ? <span class="error">{m.noStep(moveTo)}</span> : !moveOk ? <span class="error">{m.notDecisionOf(moveTo, seatName(log, pov))}</span> : null}
      </div>
      <div class="preview">
        <div class="dim">{m.previewView(seatName(log, actor))}</div>
        {renderNote(note)}
      </div>
    </div>
  );
}
