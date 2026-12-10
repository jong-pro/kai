/**
 * Calculator widgets (reviewer.md, "Annotations"): computed live from the position at a step, from the acting
 * player's view. A widget stores only its kind and options, so it always matches the log.
 */
import {
  blockName,
  blockRank,
  dangerTable,
  efficiency,
  fromKind,
  shanten,
  kind,
  splitBlocks,
  toCounts,
  ukeire,
  visibleCounts,
  type DangerFact,
  type GameLog,
  type TableState,
  type Tile,
} from "@kai/engine";
import type { Widget } from "./review.ts";
import { T, longName } from "./tiles.tsx";
import { ValueWidget } from "./ValueWidget.tsx";
import { m } from "./i18n.ts";
import { seatName } from "./describe.ts";

const closedMelds = (s: TableState, seat: number) => s.melds[seat]!.filter((m) => m.kind !== "kita").length;

export const WIDGET_KINDS: Widget["kind"][] = ["efficiency", "danger", "blocks", "value"];

interface Ctx {
  log: GameLog;
  /** The position the choice was made from (for a discard: just before it). */
  state: TableState;
  seat: number;
  /** The tile the player actually cut next, if any. */
  actual?: Tile;
  preferred?: Tile;
}

export function WidgetView({ w, ctx }: { w: Widget; ctx: Ctx }) {
  return (
    <div class="widget">
      <div class="wtitle">
        {m.widgetNames[w.kind]} <span class="dim">· {m.viewOf(seatName(ctx.log, ctx.seat))}</span>
      </div>
      {w.kind === "efficiency" ? (
        <Efficiency ctx={ctx} />
      ) : w.kind === "danger" ? (
        <Danger ctx={ctx} against={w.against} />
      ) : w.kind === "value" ? (
        <ValueWidget state={ctx.state} seat={ctx.seat} actual={ctx.actual} preferred={ctx.preferred} />
      ) : (
        <Blocks ctx={ctx} />
      )}
    </div>
  );
}

const shantenText = (n: number) => m.shanten(n);

function Efficiency({ ctx }: { ctx: Ctx }) {
  const s = ctx.state;
  const hand = s.hands[ctx.seat]!;
  const melds = closedMelds(s, ctx.seat);
  const visible = visibleCounts(s, ctx.seat);
  if (hand.length % 3 === 1) {
    const u = ukeire(toCounts(hand), melds, visible);
    return (
      <div>
        <p>
          {m.handIs(shantenText(shanten(toCounts(hand), melds).shanten), u.count)}
        </p>
        <div class="tilesline">{u.tiles.map((t, i) => <T key={i} t={t} />)}</div>
      </div>
    );
  }
  const opts = efficiency(hand, melds, visible);
  return (
    <table class="wtable">
      <thead>
        <tr>
          <th>{m.cut}</th>
          <th>{m.shantenCol}</th>
          <th>{m.live}</th>
          <th>{m.accepted}</th>
        </tr>
      </thead>
      <tbody>
        {opts.map((o, i) => {
          const isActual = ctx.actual !== undefined && kind(ctx.actual) === kind(o.discard);
          const isPref = ctx.preferred !== undefined && kind(ctx.preferred) === kind(o.discard);
          return (
            <tr key={i} class={`${isActual ? "actual" : ""} ${isPref ? "prefrow" : ""}`}>
              <td>
                <T t={o.discard} />
                {isActual ? <span class="tag">{m.played}</span> : null}
                {isPref ? <span class="tag pref">{m.preferredTag}</span> : null}
              </td>
              <td>{shantenText(o.shanten)}</td>
              <td>{o.acceptance.count}</td>
              <td class="acc">{o.acceptance.tiles.map((t, j) => <T key={j} t={t} />)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}



/** The category, or "fresh" when nothing safer than non-suji applies and nobody has cut a copy yet. */
const label = (f: DangerFact) =>
  f.openRiichi ? (f.openRiichi === "wait" ? m.openWait : m.notWait) : f.fresh && f.category === "non-suji" ? m.fresh : f.fresh && f.category === "honor" ? m.freshHonor : m.dangerCat[f.category]!;

const level = (f: DangerFact) =>
  f.openRiichi ? (f.openRiichi === "wait" ? "high" : "safe") : f.category === "genbutsu" ? "safe" : f.rms === undefined ? "" : f.rms.percent < 3.5 ? "low" : f.rms.percent < 7 ? "mid" : "high";

function Danger({ ctx, against }: { ctx: Ctx; against?: number[] }) {
  const s = ctx.state;
  const table = dangerTable(s, ctx.seat, against?.filter((o) => o !== ctx.seat && o < s.players));
  const name = (o: number) => seatName(ctx.log, o);
  return (
    <div>
      <table class="wtable danger">
        <thead>
          <tr>
            <th>{m.tileCol}</th>
            {table.opponents.map((o) => (
              <th key={o}>
                {m.vs(name(o))}
                {s.riichi[o] ? <span class="tag">{s.riichi[o]!.open ? m.openRiichi : m.riichi}</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => {
            const isActual = ctx.actual !== undefined && kind(ctx.actual) === kind(r.tile);
            const isPref = ctx.preferred !== undefined && kind(ctx.preferred) === kind(r.tile);
            return (
              <tr key={i} class={`${isActual ? "actual" : ""} ${isPref ? "prefrow" : ""}`}>
                <td>
                  <T t={r.tile} />
                  {isActual ? <span class="tag">{m.played}</span> : null}
                  {isPref ? <span class="tag pref">{m.preferredTag}</span> : null}
                </td>
                {r.facts.map((f, j) => (
                  <td key={j} class={`dz ${level(f)}`} title={f.notes.join(" ")}>
                    <div>
                      <b>{label(f)}</b>
                      {f.genbutsu === "passed-after-riichi" ? m.passedAfterRiichi : ""}
                      {f.dora ? <span class="tag dora">{f.dora === "dora" ? m.dora : m.nextToDora}</span> : null}
                    </div>
                    <div class="dim" hidden={Boolean(f.openRiichi)}>
                      {f.rms ? `${f.rms.percent}%` : ""}
                      {f.riichibook ? ` · ${f.riichibook}` : ""}
                      {f.category === "honor" || f.category === "honor-tanki-only" ? ` · ${m.seen(f.copiesSeen)}` : ""}
                      {f.category === "non-suji" && f.oneChanceSides ? ` · ${m.oneChance}` : ""}
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div class="wnote dim">
        {m.dangerNote}
      </div>
    </div>
  );
}

function Blocks({ ctx }: { ctx: Ctx }) {
  const s = ctx.state;
  const hand = s.hands[ctx.seat]!;
  const melds = closedMelds(s, ctx.seat);
  const split = splitBlocks(toCounts(hand), melds);
  const weakIdx = (() => {
    let best = -1;
    split.blocks.forEach((b, i) => {
      if (b.type === "set" || b.type === "run") return;
      if (best < 0 || blockRank(b) < blockRank(split.blocks[best]!)) best = i;
    });
    return best;
  })();
  return (
    <div>
      <div class="blocks">
        {split.blocks.map((b, i) => (
          <span key={i} class={`block ${i === weakIdx ? "weak" : ""}`} title={blockName(b)}>
            <span class="btiles">{b.kinds.map((k, j) => <T key={j} t={fromKind(k)} />)}</span>
            <span class="blabel">{m.blockLabel[b.type]}</span>
          </span>
        ))}
        {melds ? <span class="block"><span class="blabel">{m.called(melds)}</span></span> : null}
      </div>
      <p class="dim">
        {m.blocksSummary(split.count, split.complete, split.partial, split.pairs, split.floats, weakIdx >= 0 ? blockName(split.blocks[weakIdx]!) : undefined)}
      </p>
    </div>
  );
}


export { longName };
