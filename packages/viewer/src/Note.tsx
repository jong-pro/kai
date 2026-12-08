import type { GameLog, TableState, Tile } from "@kai/engine";
import type { Annotation, NoteKind } from "./review.ts";
import { RichText, T, parseTileName } from "./tiles.tsx";
import { WidgetView } from "./widgets.tsx";
import { m } from "./i18n.ts";

/** The label for a note size, in the current language. */
export const kindLabel = (k: NoteKind) => m.kinds[k]!;

export function Note({ a, log, state, actor, actual }: { a: Annotation; log: GameLog; state: TableState; actor: number; actual?: Tile }) {
  const pref = a.preferred?.tile ? parseTileName(a.preferred.tile) : undefined;
  return (
    <div class={`note k-${a.kind}`}>
      <div class="nhead">
        <span class={`badge k-${a.kind}`}>{kindLabel(a.kind)}</span>
        {a.preferred?.tile || a.preferred?.action ? (
          <span class="preferred">
            {m.preferredColon} {pref !== undefined ? <span class="inl"><T t={pref} /></span> : null}
            {a.preferred.action ? m.actions[a.preferred.action] : ""}
          </span>
        ) : null}
      </div>
      {a.text ? <RichText text={a.text} /> : <p class="quiet">{m.emptyNote}</p>}
      {a.widgets.map((w, i) => (
        <WidgetView key={i} w={w} ctx={{ log, state, seat: actor, actual, preferred: pref }} />
      ))}
    </div>
  );
}
