/**
 * Calculator widgets (reviewer.md, "Annotations"): computed live from the position at a step, from the acting
 * player's view. A widget stores only its kind, so it always matches the log.
 */
import {
  efficiency,
  handCountIssue,
  handUnknown,
  shanten,
  kind,
  toCounts,
  ukeire,
  visibleCounts,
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

export const WIDGET_KINDS: Widget["kind"][] = ["efficiency", "value"];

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
      {unreadable(ctx) ? (
        <p class="dim">{unreadable(ctx)}</p>
      ) : w.kind === "efficiency" ? (
        <Efficiency ctx={ctx} />
      ) : (
        <ValueWidget state={ctx.state} seat={ctx.seat} actual={ctx.actual} preferred={ctx.preferred} />
      )}
    </div>
  );
}

/**
 * Why the hand calculators can't read this hand (kai-log: unseen tiles, a wrong count, a dead hand), or undefined.
 * They'd otherwise show plausible but wrong numbers.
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

export { longName };
