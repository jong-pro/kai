/**
 * The result card (reviewer.md, "Result screen"): a small card over the table's centre at a win or a draw, so the
 * board stays in view. A win shows who won, the yaku, han, fu and points, how the fu was counted, and the dora and ura
 * indicators; every result lists each player's score change. Logs carry different amounts of detail (Tenhou and
 * Mahjong Soul give yaku and han; hand-made logs may give only the score changes), so each part shows only when the
 * log or Kai's own count of the hand supplies it. Points always come from the score changes.
 */
import { fromKind, handReadable, honbaPoints, handValue, scorePoints, winContext, seatWind, type GameLog, type HandValue, type Step } from "@kai/engine";
import { useState } from "preact/hooks";
import { fmtPoints, seatName } from "./describe.ts";
import { m, yakuName } from "./i18n.ts";
import { T, longName } from "./tiles.tsx";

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

const signed = (v: number) => (v > 0 ? "+" : "") + String(v);

type Agari = Extract<NonNullable<Step["event"]>, { type: "agari" }>;

/**
 * What the winner was paid for the hand itself, read from the score changes: the honba and riichi sticks taken off.
 * A tsumo also gives what each payer paid ([non-dealer, dealer]).
 */
function paid(e: Agari, s: Step["state"], log: GameLog): { points: number; pay?: [number, number] } | null {
  const d = e.deltas;
  if (!d?.length) return null;
  const hp = honbaPoints(log);
  const others = d.map((_, i) => i).filter((i) => i !== e.seat);
  if (e.from !== e.seat) return { points: e.points ?? -d[e.from]! - s.honba * hp.ron };
  const each = (i: number) => -d[i]! - s.honba * hp.tsumo;
  const dealerPay = e.seat === s.dealer ? undefined : each(s.dealer);
  const child = others.find((i) => i !== s.dealer);
  const childPay = child !== undefined ? each(child) : dealerPay!;
  const points = e.points ?? others.reduce((a, i) => a + each(i), 0);
  return { points, pay: [childPay, dealerPay ?? childPay] };
}

/** The limit a payout reaches, when han aren't known: base points 2000 mangan … 8000 yakuman. */
function limitFromPoints(points: number, dealer: boolean): string | undefined {
  const base = points / (dealer ? 6 : 4);
  if (base >= 8000) return Math.floor(base / 8000) > 1 ? m.yakumanTimes(Math.floor(base / 8000)) : m.limit.yakuman;
  if (base >= 6000) return m.limit.sanbaiman;
  if (base >= 4000) return m.limit.baiman;
  if (base >= 3000) return m.limit.haneman;
  if (base >= 2000) return m.limit.mangan;
  return undefined;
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
  const deltas = "deltas" in e ? (e.deltas ?? []) : [];
  // A dead hand (kai-log) is noten whatever the log lists.
  const tenpai = e.type === "ryuukyoku" && (e.reason === "流局" || e.reason === "exhaustive" || e.reason.startsWith("全員")) ? e.tenpai?.filter((x) => !s.dead[x]) : undefined;
  // A penalty is already in the scores at its step; a win's or draw's changes aren't yet.
  const after = (seat: number, d: number) => fmtPoints(e.type === "penalty" ? s.scores[seat]! : s.scores[seat]! + d);
  const order = Array.from({ length: log.players }, (_, i) => (pov + i) % log.players);
  return (
    <div class="result">
      <button class="rclose" onClick={() => setHidden(true)} title={m.hideTip} aria-label={m.hide}>
        ×
      </button>
      {e.type === "agari" ? (
        <Win log={log} step={step} />
      ) : e.type === "ryuukyoku" ? (
        <h3>{drawName(e.reason)}</h3>
      ) : e.type === "penalty" ? (
        <h3>{m.penalty(e.seat !== undefined ? seatName(log, e.seat) : "", e.why)}</h3>
      ) : null}
      <table class="deltas">
        <tbody>
          {order.map((seat) => {
            const d = deltas[seat] ?? 0;
            const tag = e.type === "agari" && e.from === seat && e.from !== e.seat ? m.dealtIn : tenpai ? (tenpai.includes(seat) ? m.tenpai : m.noten) : "";
            return (
              <tr key={seat} class={e.type === "agari" && e.seat === seat ? "winner" : ""}>
                <td>
                  <span class="dim">{m.wind((seat - s.dealer + s.players) % s.players)}</span> {seatName(log, seat)}
                </td>
                <td class="dim">{tag}</td>
                <td class={d > 0 ? "up" : d < 0 ? "down" : ""}>{d ? signed(d) : "±0"}</td>
                <td class="dim">{after(seat, d)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {s.honba || s.sticks ? <div class="dim rsticks">{m.honbaSticks(s.honba, s.sticks)}</div> : null}
    </div>
  );
}

function Win({ log, step }: { log: GameLog; step: Step }) {
  const e = step.event as Agari;
  const s = step.state;
  const tsumo = e.from === e.seat;
  const dealer = e.seat === s.dealer;
  // Kai's own count of the hand fills in what the log leaves out, when it agrees with the log's payout.
  let v: HandValue | null = null;
  try {
    // Only a hand Kai can read: every tile known and the count right (kai-logs may lack either).
    if (e.winTile !== undefined && handReadable(s, e.seat)) v = handValue(winContext(s, e.seat, e.winTile, tsumo, e.uraIndicators));
  } catch {
    v = null;
  }
  const got = paid(e, s, log);
  const points = got?.points ?? e.points ?? v?.points;
  if (v && points !== undefined && v.points !== points) v = null;
  const logYaku = (e.yaku ?? []).filter((y) => y.han > 0);
  const yaku = logYaku.length ? logYaku : (v?.yaku ?? []).filter((y) => y.han > 0);
  const han = e.han || v?.han || (logYaku.length ? logYaku.reduce((a, y) => a + y.han, 0) : undefined);
  const fu = e.fu || v?.fu || undefined;
  const yakuman = yaku.filter((y) => y.han >= 13).length;
  const limit = yakuman
    ? m.yakumanTimes(yakuman)
    : han && fu
      ? (() => {
          const l = scorePoints(han, fu, dealer, tsumo, 0, log.players).limit;
          return l ? m.limit[l === "yakuman" ? "kazoe" : l] : undefined;
        })()
      : points !== undefined
        ? limitFromPoints(points, dealer)
        : undefined;
  const pay = tsumo ? got?.pay : undefined;
  const pointsText = points === undefined ? "" : pay ? (dealer ? m.all(pay[0]) : `${pay[0]}-${pay[1]}`) + ` (${points})` : String(points);
  const winds = { seat: seatWind(s, e.seat), round: Math.floor(s.round / 4) };
  const fuParts = v && !v.yakuman && fu && v.fu === fu ? v.fuParts : undefined;

  return (
    <>
      <h3>{tsumo ? m.tsumoBy(seatName(log, e.seat)) : m.ronBy(seatName(log, e.seat), seatName(log, e.from))}</h3>
      {yaku.length ? (
        <ul class="yaku">
          {yaku.map((y, i) => (
            <li key={i}>
              <span>{yakuName(y.id, y.id === "seat-wind" ? winds.seat : y.id === "round-wind" ? winds.round : undefined)}</span>
              <span class="dim">{y.han >= 13 ? m.limit.yakuman : m.hanCount(y.han)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div class="hanfu">
        {[limit, fu && !yakuman ? `${fu} ${m.fu}` : "", han && !yakuman ? `${han} ${m.han}` : "", pointsText ? `${pointsText} ${m.points}` : ""]
          .filter(Boolean)
          .join(" · ")}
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
                        {Array.from(
                          {
                            length: p.id === "pair" ? 2 : p.id === "set" && p.kan ? 4 : 3,
                          },
                          (_, j) => (
                            <T key={j} t={fromKind(p.k)} />
                          ),
                        )}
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
      {/* Indicators only for Tenhou and Mahjong Soul logs, whose dora and ura are complete; every one revealed. */}
      {log.source.platform !== "other" ? (
        <div class="rind">
          {s.doraIndicators.length ? (
            <span>
              {m.doraInd}{" "}
              {s.doraIndicators.map((t, i) => (
                <T key={i} t={t} />
              ))}
            </span>
          ) : null}
          {e.uraIndicators?.length ? (
            <span>
              {m.ura}{" "}
              {e.uraIndicators.map((t, i) => (
                <T key={i} t={t} />
              ))}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
