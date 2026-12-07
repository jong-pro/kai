/**
 * Value widget: what the hand is worth at tenpai, dama and with riichi, from the decision position. Tenpai now (or
 * one cut away): each tenpai cut with its waits. One step from tenpai: each tile that brings tenpai, the best cut
 * after it, and the value range of that tenpai.
 */
import {
  YAKU,
  efficiency,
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
import { T } from "./tiles.tsx";

const yakuName = (id: string) => YAKU.find((y) => y.id === id)?.name ?? id;
const n = (x: number) => x.toLocaleString("en-US");

function detail(v: HandValue): string {
  const head = v.yakuman ? `yakuman ×${v.yakuman}` : `${v.han} han ${v.fu} fu${v.limit ? ` (${v.limit})` : ""}`;
  return `${head}: ${v.yaku.map((y) => `${yakuName(y.id)} ${y.han}`).join(", ")}`;
}

function Val({ v, tsumo, dealer }: { v: HandValue | null | undefined; tsumo?: boolean; dealer: boolean }) {
  if (!v) return <span class="dim">no yaku</span>;
  let text = n(v.points);
  if (tsumo && v.tsumoPayments) text = dealer ? `${n(v.tsumoPayments[0]!)} all` : `${n(v.tsumoPayments[1]!)}/${n(v.tsumoPayments[0]!)}`;
  return (
    <span title={detail(v)}>
      {text}
      {v.limit ? <span class="dim"> {v.limit}</span> : null}
    </span>
  );
}

function range(vals: (HandValue | null)[]): string {
  const pts = vals.filter((v): v is HandValue => v !== null).map((v) => v.points);
  if (!pts.length) return "no yaku";
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const some = pts.length < vals.length ? " (some waits no yaku)" : "";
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
  const head = (
    <p class="dim">
      {vc.dealer ? "Dealer" : "Non-dealer"} ·{" "}
      {vc.inRiichi ? "already in riichi" : vc.canRiichi ? "dama or riichi" : "open hand: no riichi"}
    </p>
  );
  const note = (
    <div class="wnote dim">
      Ron points (tsumo: non-dealers/dealer pay, or "all"), before honba and sticks. Hover a value for its yaku. Riichi
      values leave out ura dora and ippatsu; a red five as the winning tile adds 1 han.
    </div>
  );

  const options = tenpaiOptions(s, seat);
  if (options.length) {
    const mark = (t?: Tile) =>
      t === undefined ? null : (
        <>
          {actual !== undefined && kind(actual) === kind(t) ? <span class="tag">played</span> : null}
          {preferred !== undefined && kind(preferred) === kind(t) ? <span class="tag pref">preferred</span> : null}
        </>
      );
    return (
      <div>
        {head}
        <table class="wtable value">
          <thead>
            <tr>
              {options[0]!.discard !== undefined ? <th>Cut</th> : null}
              <th>Wait (live)</th>
              {vc.inRiichi ? null : (
                <>
                  <th>Dama ron</th>
                  <th>Dama tsumo</th>
                </>
              )}
              {riichiCols || vc.inRiichi ? (
                <>
                  <th>Riichi ron</th>
                  <th>Riichi tsumo</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {options.map((o, oi) =>
              o.waits.map((w: WaitValue, wi) => (
                <tr key={`${oi}-${wi}`} class={wi === 0 ? "first" : ""}>
                  {o.discard !== undefined && wi === 0 ? (
                    <td rowSpan={o.waits.length}>
                      <T t={o.discard} />
                      {mark(o.discard)}
                      {o.furiten ? <span class="tag furiten" title="A wait is in this player's pond: no ron">furiten</span> : null}
                      <div class="dim">{o.live} live</div>
                    </td>
                  ) : null}
                  <td>
                    <T t={w.tile} /> <span class="dim">×{w.live}</span>
                  </td>
                  {vc.inRiichi ? null : (
                    <>
                      <td>{o.furiten ? <span class="dim">furiten</span> : <Val v={w.dama.ron} dealer={vc.dealer} />}</td>
                      <td>
                        <Val v={w.dama.tsumo} tsumo dealer={vc.dealer} />
                      </td>
                    </>
                  )}
                  {w.riichi ? (
                    <>
                      <td>{o.furiten ? <span class="dim">furiten</span> : <Val v={w.riichi.ron} dealer={vc.dealer} />}</td>
                      <td>
                        <Val v={w.riichi.tsumo} tsumo dealer={vc.dealer} />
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
    if (cut === undefined) return <p class="quiet">No hand to project.</p>;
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
          {sh} shanten{cut !== undefined ? <> after cutting <T t={cut} /></> : null}: too far from tenpai to project values.
        </p>
      </div>
    );
  }
  const outs = projectOuts(s, seat, base);
  return (
    <div>
      {head}
      <p>
        1 shanten{cut !== undefined ? (
          <>
            {" "}
            after cutting <T t={cut} />
            {preferred !== undefined && kind(preferred) === kind(cut) ? " (preferred)" : actual !== undefined && kind(actual) === kind(cut) ? " (played)" : " (most efficient)"}
          </>
        ) : null}
        . Tiles that bring tenpai, and what that tenpai is worth:
      </p>
      <table class="wtable value">
        <thead>
          <tr>
            <th>Draw (live)</th>
            <th>Then cut</th>
            <th>Waits (live)</th>
            {vc.inRiichi ? null : <th>Dama ron</th>}
            {riichiCols || vc.inRiichi ? <th>Riichi ron</th> : null}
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
                {o.best.furiten ? <span class="tag furiten">furiten</span> : null}
              </td>
              <td class="acc">
                {o.best.waits.map((w, j) => (
                  <span key={j}>
                    <T t={w.tile} />
                    <span class="dim">×{w.live} </span>
                  </span>
                ))}
              </td>
              {vc.inRiichi ? null : <td>{range(o.best.waits.map((w) => w.dama.ron))}</td>}
              {riichiCols || vc.inRiichi ? <td>{range(o.best.waits.map((w) => (w.riichi ?? w.dama).ron))}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {note}
    </div>
  );
}
