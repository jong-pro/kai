/**
 * The result panel (reviewer.md, "Result screen"): over the table at a win or a draw, as in Tenhou. A win shows fu,
 * han and points, the yaku, the winning hand and indicators, and how the fu was counted; every result shows each
 * player's score and change in a box where that player sits. The wheel over it keeps stepping; OK hides it.
 */
import { fromKind, handValue, kind, scorePoints, seatWind, winContext, type GameLog, type HandValue, type Step, type Tile } from "@kai/engine";
import { useState } from "preact/hooks";
import { seatName } from "./describe.ts";
import { m, yakuName } from "./i18n.ts";
import { Melds, screenPos } from "./Table.tsx";
import { T, longName } from "./tiles.tsx";

const n = (x: number) => x.toLocaleString("en-US");
const byKind = (a: Tile, b: Tile) => kind(a) - kind(b) || a - b;

const DRAW_KEYS: Record<string, string> = {
  流局: "exhaustive",
  exhaustive: "exhaustive",
  全員聴牌: "allTenpai",
  全員不聴: "noneTenpai",
  流し満貫: "nagashi",
  nm: "nagashi",
  九種九牌: "nine",
  yao9: "nine",
  四風連打: "winds",
  kaze4: "winds",
  四家立直: "riichi4",
  reach4: "riichi4",
  四槓散了: "kan4",
  kan4: "kan4",
  三家和了: "ron3",
  ron3: "ron3",
};
export const drawName = (reason: string) => {
  const k = DRAW_KEYS[reason];
  return k ? m.draws_[k]! : m.drawOther(reason);
};

/** A number with Tenhou's small trailing "00": 8400 → 84 + 00. */
function Score({ v, cls = "" }: { v: number; cls?: string }) {
  const s = String(Math.abs(v));
  const sign = v < 0 ? "-" : cls === "up" ? "+" : "";
  if (Math.abs(v) < 100 || !s.endsWith("00")) return <span class={cls}>{sign + s}</span>;
  return (
    <span class={cls}>
      {sign + s.slice(0, -2)}
      <small>{s.slice(-2)}</small>
    </span>
  );
}

export function ResultPanel({ log, step, pov }: { log: GameLog; step: Step; pov: number }) {
  const [hidden, setHidden] = useState(false);
  const e = step.event!;
  if (hidden) {
    return (
      <button class="rshow" onClick={() => setHidden(false)}>
        {m.showResult}
      </button>
    );
  }
  const s = step.state;
  const deltas = "deltas" in e ? e.deltas : [];
  const tenpai = e.type === "ryuukyoku" ? e.tenpai : undefined;
  return (
    <div class="rpanel">
      {e.type === "agari" ? <Win log={log} step={step} /> : e.type === "ryuukyoku" ? <h2 class="rhead">{drawName(e.reason)}</h2> : null}
      <div class={`rseats p${log.players}`}>
        {Array.from({ length: log.players }, (_, seat) => {
          const d = deltas[seat] ?? 0;
          const wind = (seat - s.dealer + s.players) % s.players;
          const winner = e.type === "agari" && e.seat === seat;
          const loser = e.type === "agari" && e.from === seat && e.from !== e.seat;
          return (
            <div key={seat} class={`rseat at${screenPos(seat, pov, log.players)} ${winner ? "winner" : ""}`}>
              <div class="rname">
                <span class="rwind">{m.wind(wind)}</span> {seatName(log, seat)}
              </div>
              <div class="rscore">
                <Score v={s.scores[seat]!} /> {d ? <Score v={d} cls={d > 0 ? "up" : "down"} /> : null}
              </div>
              {loser ? <div class="rtag">{m.dealtIn}</div> : null}
              {tenpai && e.type === "ryuukyoku" && (e.reason === "流局" || e.reason === "exhaustive" || e.reason.startsWith("全員")) ? (
                <div class="rtag">{tenpai.includes(seat) ? m.tenpai : m.noten}</div>
              ) : null}
            </div>
          );
        })}
        <div class="rmid">{m.honbaSticks(s.honba, s.sticks)}</div>
      </div>
      <button class="rok" onClick={() => setHidden(true)} title={m.hideTip}>
        {m.hide}
      </button>
    </div>
  );
}

function Win({ log, step }: { log: GameLog; step: Step }) {
  const e = step.event as Extract<NonNullable<Step["event"]>, { type: "agari" }>;
  const s = step.state;
  const tsumo = e.from === e.seat;
  const dealer = e.seat === s.dealer;
  // Kai's own count of the hand, used for the tsumo split and the fu breakdown when it agrees with the log.
  let v: HandValue | null = null;
  try {
    if (e.winTile !== undefined) v = handValue(winContext(s, e.seat, e.winTile, tsumo, e.uraIndicators));
  } catch {
    v = null;
  }
  const yakuman = (e.yaku ?? []).filter((y) => y.han >= 13).length;
  const han = e.han ?? v?.han ?? 0;
  const fu = e.fu ?? v?.fu ?? 0;
  const calc = scorePoints(han, fu, dealer, tsumo, yakuman, log.players);
  const points = e.points ?? calc.points;
  const pay = v && v.points === points && v.tsumoPayments ? v.tsumoPayments : calc.tsumoPayments;
  const pointsText = !tsumo || !pay ? String(points) : dealer ? m.all(pay[0]!) : `${pay[1]}-${pay[0]}`;
  const limit = yakuman ? m.yakumanTimes(yakuman) : calc.limit ? m.limit[calc.limit === "yakuman" ? "kazoe" : calc.limit] : undefined;
  const winds = { seat: seatWind(s, e.seat), round: Math.floor(s.round / 4) };
  const fuParts = v && !v.yakuman && v.fu === fu && e.fu !== undefined ? v.fuParts : undefined;

  const hand = [...s.hands[e.seat]!];
  if (tsumo && e.winTile !== undefined) hand.splice(hand.lastIndexOf(e.winTile), 1);
  hand.sort(byKind);

  return (
    <>
      {/* As Tenhou: "30符 1飜 300-500点"; a limit hand shows its name instead of fu and han ("跳満 18000点"). */}
      <h2 class="rhead">
        {limit ? (
          <span class="rlimit">{limit} </span>
        ) : (
          <>
            {fu}
            <span class="unit">{m.fu}</span> {han}
            <span class="unit">{m.han}</span>{" "}
          </>
        )}
        {pointsText}
        {tsumo && dealer && pay ? null : <span class="unit">{m.points}</span>}
      </h2>
      <div class="rwho">
        {tsumo ? m.tsumoBy(seatName(log, e.seat)) : m.ronBy(seatName(log, e.seat), seatName(log, e.from))}
        {limit && !yakuman ? ` · ${fu}${m.fu} ${han}${m.han}` : ""}
      </div>
      <ul class="ryaku">
        {(e.yaku ?? [])
          .filter((y) => y.han > 0)
          .map((y, i) => (
            <li key={i}>
              <span>{yakuName(y.id, y.id === "seat-wind" ? winds.seat : y.id === "round-wind" ? winds.round : undefined)}</span>
              <span class="rhan">{y.han >= 13 ? m.limit.yakuman : m.hanCount(y.han)}</span>
            </li>
          ))}
      </ul>
      <div class="rhand">
        {hand.map((t, i) => (
          <T key={i} t={t} />
        ))}
        {e.winTile !== undefined ? (
          <>
            <span class="gap" />
            <T t={e.winTile} cls="fresh" />
          </>
        ) : null}
        <Melds melds={s.melds[e.seat]!} seat={e.seat} players={s.players} />
      </div>
      <div class="rind">
        <span>
          {m.doraInd} {s.doraIndicators.map((t, i) => <T key={i} t={t} />)}
        </span>
        {e.uraIndicators?.length ? (
          <span>
            {m.ura} {e.uraIndicators.map((t, i) => <T key={i} t={t} />)}
          </span>
        ) : null}
      </div>
      {fuParts ? (
        <details class="rfu">
          <summary>
            {m.howFu}: {fuParts.map((p) => p.fu).join(" + ")} = {fu}
          </summary>
          <table>
            <tbody>
              {fuParts.map((p, i) => (
                <tr key={i}>
                  <td>
                    {m.fuPart(p, "k" in p ? longName(fromKind(p.k)) : "")}
                    {"k" in p ? (
                      <span class="rfut">
                        {Array.from({ length: p.id === "pair" ? 2 : p.id === "set" && p.kan ? 4 : 3 }, (_, j) => (
                          <T key={j} t={fromKind(p.k)} />
                        ))}
                      </span>
                    ) : null}
                  </td>
                  <td class="rfun">+{p.fu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </>
  );
}
