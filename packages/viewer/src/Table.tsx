/**
 * The table: four seat layers rotated around a centre square (layout after killerducky/killer_mortal_gui, MIT).
 * The viewed seat sits at the bottom.
 */
import { YAKU, kind, roundName, type GameLog, type Meld, type PondTile, type Step, type Tile } from "@kai/engine";
import { Back, T, longName } from "./tiles.tsx";

const WINDS = ["East", "South", "West", "North"];

/** Screen position (0 bottom, 1 right, 2 top, 3 left) of `seat` seen from `pov`. */
export function screenPos(seat: number, pov: number, players: number): number {
  const d = (seat - pov + players) % players;
  return players === 4 ? d : d === 0 ? 0 : d === 1 ? 1 : 3;
}

const byKind = (a: Tile, b: Tile) => kind(a) - kind(b) || a - b;

interface Props {
  log: GameLog;
  step: Step;
  pov: number;
  handsOpen: boolean;
  /** Tile kind the reviewer would have cut, outlined in the acting hand. */
  preferredTile?: Tile;
  /** Seat whose hand the preferred tile is in. */
  actor?: number;
}

export function Table({ log, step, pov, handsOpen, preferredTile, actor }: Props) {
  const s = step.state;
  const n = log.players;
  const seats = Array.from({ length: n }, (_, i) => i);
  const dora = [...s.doraIndicators];
  return (
    <div class="board" id="board">
      <div class="centre">
        <div class="rd">
          {roundName(s.round)}
          {s.honba ? <span class="honba">-{s.honba}</span> : null}
        </div>
        <div class="wall">{s.wallLeft} left</div>
        {s.sticks ? <div class="sticks">{s.sticks} riichi stick{s.sticks > 1 ? "s" : ""}</div> : null}
        <div class="dora">
          {dora.map((t, i) => <T key={i} t={t} title={`dora indicator ${longName(t)}`} />)}
          {Array.from({ length: Math.max(0, 5 - dora.length) }, (_, i) => <Back key={"b" + i} />)}
        </div>
      </div>
      {seats.map((seat) => (
        <Seat
          key={seat}
          seat={seat}
          pos={screenPos(seat, pov, n)}
          log={log}
          step={step}
          open={seat === pov || handsOpen || step.reveal.includes(seat)}
          preferredTile={actor === seat ? preferredTile : undefined}
        />
      ))}
      {step.kind === "result" || step.kind === "ryuukyoku" ? <Result log={log} step={step} pov={pov} /> : null}
    </div>
  );
}

function Seat({ seat, pos, log, step, open, preferredTile }: { seat: number; pos: number; log: GameLog; step: Step; open: boolean; preferredTile?: Tile }) {
  const s = step.state;
  const drawn = s.drawn?.seat === seat && step.kind !== "riichi" ? s.drawn.tile : undefined;
  const drawnForRiichi = step.kind === "riichi" && step.seat === seat ? s.drawn?.tile : undefined;
  const all = [...s.hands[seat]!];
  const apart = drawn ?? drawnForRiichi;
  if (apart !== undefined) all.splice(all.lastIndexOf(apart), 1);
  const hand = all.sort(byKind);
  // The tile this step acts on: the riichi declaration still in hand.
  const lift = step.kind === "riichi" && step.seat === seat ? step.tile : undefined;
  let lifted = false;
  const cls = (t: Tile) => {
    let c = pos === 0 ? "mine" : "";
    if (lift !== undefined && !lifted && t === lift) {
      lifted = true;
      c += " lift";
    }
    if (preferredTile !== undefined && kind(t) === kind(preferredTile)) c += " pref";
    return c;
  };
  const wind = (seat - s.dealer + s.players) % s.players;
  const winner = step.kind === "win" && step.seat === seat;
  const lastDiscard = step.kind === "discard" && step.seat === seat;
  return (
    <div class={`layer r${pos}`}>
      {s.riichi[seat]?.accepted ? <div class="stick" title="riichi stick" /> : null}
      <div class="seatinfo">
        <b>{log.names[seat] || `Seat ${seat + 1}`}</b> <span class={wind === 0 ? "dl" : ""}>{WINDS[wind]}</span>{" "}
        {s.scores[seat]!.toLocaleString("en-US")}
      </div>
      <Pond pond={s.ponds[seat]!} lastDiscard={lastDiscard} />
      <div class="hand">
        {open
          ? hand.map((t, i) => <T key={i} t={t} cls={cls(t)} />)
          : hand.map((_, i) => <Back key={i} cls="back" />)}
        {apart !== undefined ? (
          <>
            <span class="gap" />
            {open ? <T t={apart} cls={cls(apart) + (step.kind === "draw" && step.seat === seat ? " fresh" : "")} /> : <Back cls="back" />}
          </>
        ) : null}
        {winner && step.event?.type === "agari" && step.event.from !== seat && step.event.winTile !== undefined ? (
          <>
            <span class="gap" />
            <T t={step.event.winTile} cls={`${pos === 0 ? "mine" : ""} fresh`} />
          </>
        ) : null}
        <Melds melds={s.melds[seat]!} seat={seat} players={s.players} />
      </div>
      {step.callout && step.seat === seat ? <div class={`callout c-${step.callout}`}>{step.callout}</div> : null}
    </div>
  );
}

function Pond({ pond, lastDiscard }: { pond: PondTile[]; lastDiscard: boolean }) {
  // Called tiles leave the pond; if the riichi tile was called, the next tile is turned sideways instead.
  let sidewaysPending = false;
  const shown: { p: PondTile; sideways: boolean }[] = [];
  for (const p of pond) {
    if (p.riichi) sidewaysPending = true;
    if (p.called) continue;
    shown.push({ p, sideways: sidewaysPending });
    sidewaysPending = false;
  }
  const last = pond.at(-1);
  return (
    <div class="pond">
      {shown.map(({ p, sideways }, i) => (
        <T
          key={i}
          t={p.tile}
          cls={`${sideways ? "sideways" : ""} ${p.tsumogiri ? "tg" : ""} ${lastDiscard && p === last ? "latest" : ""}`}
          title={`${longName(p.tile)}${p.tsumogiri ? " (tsumogiri)" : ""}${p.riichi ? " (riichi)" : ""}`}
        />
      ))}
    </div>
  );
}

function Melds({ melds, seat, players }: { melds: Meld[]; seat: number; players: number }) {
  if (!melds.length) return null;
  return (
    <span class="melds">
      {melds.map((m, i) => (
        <span key={i}>{meldTiles(m, seat, players)}</span>
      ))}
    </span>
  );
}

function meldTiles(m: Meld, seat: number, players: number) {
  if (m.kind === "kita") return <T t={m.tiles[0]!} />;
  if (m.kind === "ankan") {
    const t = [...m.tiles].sort(byKind);
    return [<Back key={0} />, <T key={1} t={t[1]!} />, <T key={2} t={t[2]!} />, <Back key={3} />];
  }
  // Called tile sideways, on the side it came from: left from kamicha, middle from toimen, right from shimocha.
  const own = [...m.tiles];
  if (m.called !== undefined) own.splice(own.indexOf(m.called), 1);
  own.sort(byKind);
  const d = m.from === undefined ? 0 : (m.from - seat + 4) % 4;
  const rel = players === 3 && d === 2 ? 3 : d; // sanma: two seats on is kamicha
  const called = m.called !== undefined ? <T key="c" t={m.called} cls="sideways" /> : null;
  // A kakan's added tile stacks on the called one: shown as a second sideways tile beside it.
  const added = m.kind === "kakan" ? own.pop() : undefined;
  const side = added !== undefined ? (
    <span class="stack" key="s">
      {called}
      <T t={added} cls="sideways" />
    </span>
  ) : (
    called
  );
  const tiles = own.map((t, i) => <T key={i} t={t} />);
  if (rel === 3) return [side, ...tiles];
  if (rel === 2) return [tiles[0], side, ...tiles.slice(1)];
  return [...tiles, side];
}

function Result({ log, step, pov }: { log: GameLog; step: Step; pov: number }) {
  const e = step.event!;
  const names = (seat: number) => log.names[seat] || `Seat ${seat + 1}`;
  const deltas = "deltas" in e ? e.deltas : [];
  const order = Array.from({ length: log.players }, (_, i) => (pov + i) % log.players);
  return (
    <div class="result">
      {e.type === "agari" ? (
        <>
          <h3>
            {names(e.seat)} {e.from === e.seat ? "tsumo" : `ron from ${names(e.from)}`}
          </h3>
          <ul class="yaku">
            {(e.yaku ?? []).map((y, i) => (
              <li key={i}>
                {YAKU.find((d) => d.id === y.id)?.name ?? y.id} <span class="dim">{y.han} han</span>
              </li>
            ))}
          </ul>
          <div class="hanfu">
            {e.han ? `${e.han} han` : ""}
            {e.fu ? ` ${e.fu} fu` : ""}
            {e.points ? ` · ${e.points.toLocaleString("en-US")} points` : ""}
          </div>
          {e.uraIndicators?.length ? (
            <div class="ura">
              ura indicators {e.uraIndicators.map((t, i) => <T key={i} t={t} />)}
            </div>
          ) : null}
        </>
      ) : e.type === "ryuukyoku" ? (
        <h3>{drawName(e.reason)}</h3>
      ) : null}
      <table class="deltas">
        <tbody>
          {order.map((s) => (
            <tr key={s}>
              <td>{names(s)}</td>
              <td class={deltas[s]! > 0 ? "up" : deltas[s]! < 0 ? "down" : ""}>
                {deltas[s]! > 0 ? "+" : ""}
                {(deltas[s] ?? 0).toLocaleString("en-US")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DRAWS: Record<string, string> = {
  流局: "Exhaustive draw",
  exhaustive: "Exhaustive draw",
  全員聴牌: "Draw: all tenpai",
  全員不聴: "Draw: nobody tenpai",
  流し満貫: "Nagashi mangan",
  nm: "Nagashi mangan",
  九種九牌: "Abortive draw: nine terminals",
  yao9: "Abortive draw: nine terminals",
  四風連打: "Abortive draw: four winds",
  kaze4: "Abortive draw: four winds",
  四家立直: "Abortive draw: four riichi",
  reach4: "Abortive draw: four riichi",
  四槓散了: "Abortive draw: four kans",
  kan4: "Abortive draw: four kans",
  三家和了: "Abortive draw: triple ron",
  ron3: "Abortive draw: triple ron",
};
const drawName = (reason: string) => DRAWS[reason] ?? `Draw (${reason})`;
