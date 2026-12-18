/**
 * Calculator widgets (reviewer.md, "Annotations"): computed live from the position at a step, from the acting
 * player's view. A widget stores only its kind and options, so it always matches the log.
 */
import {
  dangerTable,
  efficiency,
  handCountIssue,
  handUnknown,
  shanten,
  kind,
  toCounts,
  ukeire,
  visibleCounts,
  type DangerFact,
  type GameLog,
  type TableState,
  type Tile,
} from "@kai/engine";
import { useState } from "preact/hooks";
import type { Widget } from "./review.ts";
import { T, longName } from "./tiles.tsx";
import { ValueWidget } from "./ValueWidget.tsx";
import { m } from "./i18n.ts";
import { seatName } from "./describe.ts";

const closedMelds = (s: TableState, seat: number) => s.melds[seat]!.filter((m) => m.kind !== "kita").length;

export const WIDGET_KINDS: Widget["kind"][] = ["efficiency", "danger", "value"];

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
      {w.kind !== "danger" && unreadable(ctx) ? (
        <p class="dim">{unreadable(ctx)}</p>
      ) : w.kind === "efficiency" ? (
        <Efficiency ctx={ctx} />
      ) : w.kind === "danger" ? (
        <Danger ctx={ctx} against={w.against} />
      ) : (
        <ValueWidget state={ctx.state} seat={ctx.seat} actual={ctx.actual} preferred={ctx.preferred} />
      )}
    </div>
  );
}

/**
 * Why the hand calculators can't read this hand (kai-log: unseen tiles, a wrong count, a dead hand), or undefined.
 * They'd otherwise show plausible but wrong numbers. The danger widget reads only ponds and melds, so it still works.
 */
function unreadable(ctx: Ctx): string | undefined {
  const s = ctx.state;
  if (s.dead[ctx.seat]) return m.handDead;
  if (handUnknown(s, ctx.seat)) return m.handUnknown;
  if (handCountIssue(s, ctx.seat)) return m.handIrregular;
  return undefined;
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
  // Cuts that leave the same shanten and accept the same tiles share one row, as in Tenhou's 牌理 (owner,
  // 2026-12-14); the actual and preferred tags sit by their tile.
  const rows: { cuts: Tile[]; o: (typeof opts)[number] }[] = [];
  const byKey = new Map<string, (typeof rows)[number]>();
  for (const o of opts) {
    const key = `${o.shanten}|${o.acceptance.tiles.map(kind).join(",")}`;
    const row = byKey.get(key);
    if (row) row.cuts.push(o.discard);
    else {
      const r = { cuts: [o.discard], o };
      byKey.set(key, r);
      rows.push(r);
    }
  }
  const isActual = (t: Tile) => ctx.actual !== undefined && kind(ctx.actual) === kind(t);
  const isPref = (t: Tile) => ctx.preferred !== undefined && kind(ctx.preferred) === kind(t);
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
        {rows.map(({ cuts, o }, i) => (
          <tr key={i} class={`${cuts.some(isActual) ? "actual" : ""} ${cuts.some(isPref) ? "prefrow" : ""}`}>
            <td class="cuts">
              {cuts.map((t, j) => (
                <span key={j} class="cut">
                  <T t={t} />
                  {isActual(t) ? <span class="tag">{m.played}</span> : null}
                  {isPref(t) ? <span class="tag pref">{m.preferredTag}</span> : null}
                </span>
              ))}
            </td>
            <td>{shantenText(o.shanten)}</td>
            <td>{o.acceptance.count}</td>
            <td class="acc">{o.acceptance.tiles.map((t, j) => <T key={j} t={t} />)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}



/** The category, or "fresh" when nothing safer than non-suji applies and nobody has cut a copy yet. */
const label = (f: DangerFact) =>
  f.fresh && f.category === "non-suji" ? m.fresh : f.fresh && f.category === "honor" ? m.freshHonor : m.dangerCat[f.category]!;

const level = (f: DangerFact) =>
  f.category === "genbutsu" ? "safe" : f.rms === undefined ? "" : f.rms.percent < 3.5 ? "low" : f.rms.percent < 7 ? "mid" : "high";

/** The page opened first: the opponent in riichi (the earliest declarer if several), else the first in seat order. */
const firstPage = (s: TableState, opponents: number[]) => {
  const inRiichi = opponents.filter((o) => s.riichi[o]).sort((a, b) => s.riichi[a]!.seq - s.riichi[b]!.seq);
  return inRiichi[0] ?? opponents[0]!;
};

function Danger({ ctx, against }: { ctx: Ctx; against?: number[] }) {
  const s = ctx.state;
  const table = dangerTable(s, ctx.seat, against?.filter((o) => o !== ctx.seat && o < s.players));
  const name = (o: number) => seatName(ctx.log, o);
  // One opponent per page, paged with arrows by the name (owner, 2026-12-14). The page is view state, not saved.
  const [picked, setPicked] = useState<number | undefined>(undefined);
  const ops = table.opponents;
  const opp = picked !== undefined && ops.includes(picked) ? picked : firstPage(s, ops);
  const col = ops.indexOf(opp);
  const turn = (d: number) => setPicked(ops[(col + d + ops.length) % ops.length]);
  return (
    <div>
      <table class="wtable danger">
        <thead>
          <tr>
            <th>{m.tileCol}</th>
            <th>
              <div class="dpager">
                {ops.length > 1 ? (
                  <button class="dpage" title={m.prevOpponent} aria-label={m.prevOpponent} onClick={() => turn(-1)}>
                    ‹
                  </button>
                ) : null}
                <span class="dwho">
                  {m.vs(name(opp))}
                  {s.riichi[opp] ? <span class="tag">{m.riichi}</span> : null}
                  {ops.length > 1 ? <span class="dim dcount"> {col + 1}/{ops.length}</span> : null}
                </span>
                {ops.length > 1 ? (
                  <button class="dpage" title={m.nextOpponent} aria-label={m.nextOpponent} onClick={() => turn(1)}>
                    ›
                  </button>
                ) : null}
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => {
            const isActual = ctx.actual !== undefined && kind(ctx.actual) === kind(r.tile);
            const isPref = ctx.preferred !== undefined && kind(ctx.preferred) === kind(r.tile);
            const f = r.facts[col]!;
            return (
              <tr key={i} class={`${isActual ? "actual" : ""} ${isPref ? "prefrow" : ""}`}>
                <td>
                  <T t={r.tile} />
                  {isActual ? <span class="tag">{m.played}</span> : null}
                  {isPref ? <span class="tag pref">{m.preferredTag}</span> : null}
                </td>
                <td class={`dz ${level(f)}`} title={f.notes.join(" ")}>
                  <div>
                    <b>{label(f)}</b>
                    {f.genbutsu === "passed-after-riichi" ? m.passedAfterRiichi : ""}
                    {f.dora ? <span class="tag dora">{f.dora === "dora" ? m.dora : m.nextToDora}</span> : null}
                  </div>
                  <div class="dim">
                    {f.rms ? `${f.rms.percent}%` : ""}
                    {f.riichibook ? ` · ${f.riichibook}` : ""}
                    {f.category === "honor" || f.category === "honor-tanki-only" ? ` · ${m.seen(f.copiesSeen)}` : ""}
                    {f.category === "non-suji" && f.oneChanceSides ? ` · ${m.oneChance}` : ""}
                  </div>
                </td>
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

export { longName };
