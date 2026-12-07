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

const closedMelds = (s: TableState, seat: number) => s.melds[seat]!.filter((m) => m.kind !== "kita").length;

export const WIDGET_NAMES: Record<Widget["kind"], string> = { efficiency: "Efficiency", danger: "Danger", blocks: "Six blocks", value: "Value" };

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
        {WIDGET_NAMES[w.kind]} <span class="dim">· {ctx.log.names[ctx.seat] || `Seat ${ctx.seat + 1}`}'s view</span>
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

const shantenText = (n: number) => (n < 0 ? "complete" : n === 0 ? "tenpai" : `${n}-shanten`);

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
          Hand is {shantenText(shanten(toCounts(hand), melds).shanten)}; {u.count} live tiles improve it:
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
          <th>Cut</th>
          <th>Shanten</th>
          <th>Live</th>
          <th>Accepted tiles</th>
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
                {isActual ? <span class="tag">played</span> : null}
                {isPref ? <span class="tag pref">preferred</span> : null}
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


const CAT: Record<DangerFact["category"], string> = {
  genbutsu: "genbutsu",
  honor: "honor",
  "honor-tanki-only": "honor (tanki only)",
  suji: "suji",
  nakasuji: "nakasuji",
  "no-chance": "no-chance",
  "half-suji": "half-suji",
  "non-suji": "non-suji",
};

/** The category, or "fresh" when nothing safer than non-suji applies and nobody has cut a copy yet. */
const label = (f: DangerFact) =>
  f.fresh && f.category === "non-suji" ? "fresh" : f.fresh && f.category === "honor" ? "fresh honor" : CAT[f.category];

const level = (f: DangerFact) =>
  f.category === "genbutsu" ? "safe" : f.rms === undefined ? "" : f.rms.percent < 3.5 ? "low" : f.rms.percent < 7 ? "mid" : "high";

function Danger({ ctx, against }: { ctx: Ctx; against?: number[] }) {
  const s = ctx.state;
  const table = dangerTable(s, ctx.seat, against?.filter((o) => o !== ctx.seat && o < s.players));
  const name = (o: number) => ctx.log.names[o] || `Seat ${o + 1}`;
  return (
    <div>
      <table class="wtable danger">
        <thead>
          <tr>
            <th>Tile</th>
            {table.opponents.map((o) => (
              <th key={o}>
                vs {name(o)}
                {s.riichi[o] ? <span class="tag">riichi</span> : null}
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
                  {isActual ? <span class="tag">played</span> : null}
                  {isPref ? <span class="tag pref">preferred</span> : null}
                </td>
                {r.facts.map((f, j) => (
                  <td key={j} class={`dz ${level(f)}`} title={f.notes.join(" ")}>
                    <div>
                      <b>{label(f)}</b>
                      {f.genbutsu === "passed-after-riichi" ? " (passed)" : ""}
                      {f.dora ? <span class="tag dora">{f.dora === "dora" ? "dora" : "next to dora"}</span> : null}
                    </div>
                    <div class="dim">
                      {f.rms ? `${f.rms.percent}%` : ""}
                      {f.riichibook ? ` · ${f.riichibook}` : ""}
                      {f.category === "honor" || f.category === "honor-tanki-only" ? ` · ${f.copiesSeen} seen` : ""}
                      {f.category === "non-suji" && f.oneChanceSides ? " · one-chance" : ""}
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div class="wnote dim">
        % = deal-in rate against riichi (Riichi Mahjong Strategy p.128); letters = Riichi Book I rank. Fresh = nobody has cut
        one yet. Hover a cell for the per-side reading (suji, kabe, one-chance).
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
  const label: Record<string, string> = { set: "set", run: "run", pair: "pair", ryanmen: "ryanmen", penchan: "penchan", kanchan: "kanchan", float: "floater" };
  return (
    <div>
      <div class="blocks">
        {split.blocks.map((b, i) => (
          <span key={i} class={`block ${i === weakIdx ? "weak" : ""}`} title={blockName(b)}>
            <span class="btiles">{b.kinds.map((k, j) => <T key={j} t={fromKind(k)} />)}</span>
            <span class="blabel">{label[b.type]}</span>
          </span>
        ))}
        {melds ? <span class="block"><span class="blabel">+{melds} called</span></span> : null}
      </div>
      <p class="dim">
        {split.count} blocks ({split.complete} complete, {split.partial} partial, {split.pairs} pair{split.pairs === 1 ? "" : "s"}), {split.floats} floater
        {split.floats === 1 ? "" : "s"}
        {weakIdx >= 0 ? `; weakest: ${blockName(split.blocks[weakIdx]!)}` : ""}.
      </p>
    </div>
  );
}


export { longName };
