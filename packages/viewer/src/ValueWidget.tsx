/**
 * Value widget: what the hand is worth at tenpai, dama and with riichi, from the decision position. Tenpai now (or
 * one cut away): each tenpai cut with its waits. One step from tenpai: each tile that brings tenpai, the best cut
 * after it, and the value range of that tenpai.
 */
import {
  efficiency,
  seatWind,
  kind,
  projectOuts,
  shanten,
  tenpaiOptions,
  toCounts,
  valueContext,
  visibleCounts,
  type HandValue,
  type TableState,
  type Tile,
  type WaitValue,
} from "@kai/engine";
import { m, yakuName } from "./i18n.ts";
import { T } from "./tiles.tsx";

const n = (x: number) => x.toLocaleString("en-US");
/** The winds that name a seat-wind or round-wind yaku. */
type Winds = { seat: number; round: number };

const limitName = (v: HandValue) => (v.limit ? m.limit[v.limit === "yakuman" && !v.yakuman ? "kazoe" : v.limit] : undefined);

function detail(v: HandValue, w: Winds): string {
  const head = v.yakuman ? m.yakumanTimes(v.yakuman) : m.valueDetail(v.han, v.fu, limitName(v));
  const name = (id: string) => yakuName(id, id === "seat-wind" ? w.seat : id === "round-wind" ? w.round : undefined);
  return `${head}: ${v.yaku.map((y) => `${name(y.id)} ${y.han}`).join(", ")}`;
}

function Val({ v, tsumo, dealer, w }: { v: HandValue | null | undefined; tsumo?: boolean; dealer: boolean; w: Winds }) {
  if (!v) return <span class="dim">{m.noYaku}</span>;
  let text = n(v.points);
  if (tsumo && v.tsumoPayments) text = dealer ? m.all(n(v.tsumoPayments[0]!)) : `${n(v.tsumoPayments[1]!)}/${n(v.tsumoPayments[0]!)}`;
  return (
    <span title={detail(v, w)}>
      {text}
      {v.limit ? <span class="dim"> {limitName(v)}</span> : null}
    </span>
  );
}

function range(vals: (HandValue | null)[]): string {
  const pts = vals.filter((v): v is HandValue => v !== null).map((v) => v.points);
  if (!pts.length) return m.noYaku;
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const some = pts.length < vals.length ? m.someNoYaku : "";
  return (lo === hi ? n(lo) : `${n(lo)}–${n(hi)}`) + some;
}

interface Props {
  state: TableState;
  seat: number;
  actual?: Tile;
  preferred?: Tile;
}

export function ValueWidget({ state: s, seat, actual, preferred }: Props) {
  const vc = valueContext(s, seat);
  const hand = s.hands[seat]!;
  const melds = s.melds[seat]!.filter((m) => m.kind !== "kita").length;
  const riichiCols = vc.canRiichi;
  const w: Winds = { seat: seatWind(s, seat), round: Math.floor(s.round / 4) };
  const head = (
    <p class="dim">
      {vc.dealer ? m.dealer : m.nonDealer} ·{" "}
      {vc.inRiichi ? m.alreadyRiichi : vc.canRiichi ? m.damaOrRiichi : m.openNoRiichi}
    </p>
  );
  const note = (
    <div class="wnote dim">
      {m.valueNote}
    </div>
  );

  const options = tenpaiOptions(s, seat);
  if (options.length) {
    const mark = (t?: Tile) =>
      t === undefined ? null : (
        <>
          {actual !== undefined && kind(actual) === kind(t) ? <span class="tag">{m.played}</span> : null}
          {preferred !== undefined && kind(preferred) === kind(t) ? <span class="tag pref">{m.preferredTag}</span> : null}
        </>
      );
    return (
      <div>
        {head}
        <table class="wtable value">
          <thead>
            <tr>
              {options[0]!.discard !== undefined ? <th>{m.cut}</th> : null}
              <th>{m.waitLive}</th>
              {vc.inRiichi ? null : (
                <>
                  <th>{m.damaRon}</th>
                  <th>{m.damaTsumo}</th>
                </>
              )}
              {riichiCols || vc.inRiichi ? (
                <>
                  <th>{m.riichiRon}</th>
                  <th>{m.riichiTsumo}</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {options.map((o, oi) =>
              o.waits.map((x: WaitValue, wi) => (
                <tr key={`${oi}-${wi}`} class={wi === 0 ? "first" : ""}>
                  {o.discard !== undefined && wi === 0 ? (
                    <td rowSpan={o.waits.length}>
                      <T t={o.discard} />
                      {mark(o.discard)}
                      {o.furiten ? <span class="tag furiten" title={m.furitenTip}>{m.furiten}</span> : null}
                      <div class="dim">{m.liveCount(o.live)}</div>
                    </td>
                  ) : null}
                  <td>
                    <T t={x.tile} /> <span class="dim">×{x.live}</span>
                  </td>
                  {vc.inRiichi ? null : (
                    <>
                      <td>{o.furiten ? <span class="dim">{m.furiten}</span> : <Val v={x.dama.ron} dealer={vc.dealer} w={w} />}</td>
                      <td>
                        <Val v={x.dama.tsumo} tsumo dealer={vc.dealer} w={w} />
                      </td>
                    </>
                  )}
                  {x.riichi ? (
                    <>
                      <td>{o.furiten ? <span class="dim">{m.furiten}</span> : <Val v={x.riichi.ron} dealer={vc.dealer} w={w} />}</td>
                      <td>
                        <Val v={x.riichi.tsumo} tsumo dealer={vc.dealer} w={w} />
                      </td>
                    </>
                  ) : null}
                </tr>
              )),
            )}
          </tbody>
        </table>
        {note}
      </div>
    );
  }

  // Not tenpai: project from the 13-tile hand (after the preferred, played or most efficient cut).
  let base = hand;
  let cut: Tile | undefined;
  if (hand.length % 3 === 2) {
    cut = preferred ?? actual ?? efficiency(hand, melds, visibleCounts(s, seat))[0]?.discard;
    if (cut === undefined) return <p class="quiet">{m.noHand}</p>;
    base = [...hand];
    const i = base.findIndex((t) => kind(t) === kind(cut!));
    if (i >= 0) base.splice(i, 1);
  }
  const sh = shanten(toCounts(base), melds).shanten;
  if (sh > 1) {
    return (
      <div>
        {head}
        <p class="quiet">
          {m.tooFar(sh)}{cut !== undefined ? <> {m.afterCutting} <T t={cut} /></> : null}{m.tooFarTail}
        </p>
      </div>
    );
  }
  const outs = projectOuts(s, seat, base);
  return (
    <div>
      {head}
      <p>
        {m.oneShanten}{cut !== undefined ? (
          <>
            {" "}
            {m.afterCutting} <T t={cut} />
            {preferred !== undefined && kind(preferred) === kind(cut) ? m.preferredP : actual !== undefined && kind(actual) === kind(cut) ? m.playedP : m.mostEfficient}
          </>
        ) : null}
        {m.outsIntro}
      </p>
      <table class="wtable value">
        <thead>
          <tr>
            <th>{m.drawLive}</th>
            <th>{m.thenCut}</th>
            <th>{m.waitsLive}</th>
            {vc.inRiichi ? null : <th>{m.damaRon}</th>}
            {riichiCols || vc.inRiichi ? <th>{m.riichiRon}</th> : null}
          </tr>
        </thead>
        <tbody>
          {outs.map((o, i) => (
            <tr key={i}>
              <td>
                <T t={o.draw} /> <span class="dim">×{o.live}</span>
              </td>
              <td>
                <T t={o.best.discard!} />
                {o.best.furiten ? <span class="tag furiten">{m.furiten}</span> : null}
              </td>
              <td class="acc">
                {o.best.waits.map((x, j) => (
                  <span key={j}>
                    <T t={x.tile} />
                    <span class="dim">×{x.live} </span>
                  </span>
                ))}
              </td>
              {vc.inRiichi ? null : <td>{range(o.best.waits.map((x) => x.dama.ron))}</td>}
              {riichiCols || vc.inRiichi ? <td>{range(o.best.waits.map((x) => (x.riichi ?? x.dama).ron))}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {note}
    </div>
  );
}
