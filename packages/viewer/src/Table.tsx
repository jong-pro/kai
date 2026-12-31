/**
 * The table: four seat layers rotated around a centre square (layout after killerducky/killer_mortal_gui, MIT).
 * The viewed seat sits at the bottom.
 */
import { FLOWERS, isFlower, handCountIssue, isUnknown, kind, type GameLog, type Meld, type PondTile, type Step, type Tile } from "@kai/engine";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { fmtPoints, seatName } from "./describe.ts";
import { safePicture, type PlayerInfo } from "./review.ts";
import { m } from "./i18n.ts";
import { ResultPanel } from "./Result.tsx";
import { Back, T, longName } from "./tiles.tsx";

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
  /** The review's player names and pictures. */
  players?: PlayerInfo[];
  /** Clicking a player's name watches the table from their seat (reviewer.md, "Camera"). */
  onWatch?: (seat: number) => void;
}

export function Table({ log, step, pov, handsOpen, preferredTile, actor, players, onWatch }: Props) {
  const s = step.state;
  const n = log.players;
  const seats = Array.from({ length: n }, (_, i) => i);
  const dora = [...s.doraIndicators];
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => markLips(board.current));
  // Hovering the centre shows each other player's score relative to the viewed player's, as in Tenhou.
  const [diff, setDiff] = useState(false);
  // Touch screens have no hover, so there a tap toggles it.
  const touch = useRef(false);
  const hover = {
    onPointerEnter: (e: PointerEvent) => e.pointerType === "mouse" && setDiff(true),
    onPointerLeave: (e: PointerEvent) => e.pointerType === "mouse" && setDiff(false),
    onPointerDown: (e: PointerEvent) => {
      touch.current = e.pointerType !== "mouse";
    },
    onClick: () => touch.current && setDiff((d) => !d),
  };
  return (
    <div class="board" id="board" ref={board}>
      <div class="centre" {...hover}>
        <div class="rd">{m.roundLong(s.round)}</div>
        <div class="wall">{m.left(s.wallLeft)}</div>
        {/* The honba count always shows, ×0 included; riichi sticks only when some are on the table. */}
        <div class="sticks">
          {s.sticks ? (
            <span title={m.sticks(s.sticks)}>
              <Stick kind="riichi" /> ×{s.sticks}
            </span>
          ) : null}
          <span title={m.honbaCount(s.honba)}>
            <Stick kind="honba" /> ×{s.honba}
          </span>
        </div>
        <div class="dora">
          {dora.map((t, i) => (
            <T key={i} t={t} title={m.doraIndicator(longName(t))} />
          ))}
          {Array.from({ length: Math.max(0, 5 - dora.length) }, (_, i) => (
            <Back key={"b" + i} />
          ))}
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
          handsOpen={handsOpen}
          preferredTile={actor === seat ? preferredTile : undefined}
          diffFrom={diff ? pov : undefined}
          picture={safePicture(players?.[seat]?.picture)}
          hover={hover}
          onWatch={onWatch && seat !== pov ? () => onWatch(seat) : undefined}
        />
      ))}
      {step.kind === "result" || step.kind === "ryuukyoku" || step.kind === "penalty" ? <ResultPanel key={step.id} log={log} step={step} pov={pov} /> : null}
    </div>
  );
}

function Seat({
  seat,
  pos,
  log,
  step,
  open,
  handsOpen,
  preferredTile,
  diffFrom,
  picture,
  hover,
  onWatch,
}: {
  seat: number;
  pos: number;
  log: GameLog;
  step: Step;
  open: boolean;
  /** "All hands" is on: open-riichi tiles get their outline only then. */
  handsOpen: boolean;
  preferredTile?: Tile;
  /** Show this seat's score relative to that seat's. */
  diffFrom?: number;
  picture?: string;
  hover: Record<string, (e: PointerEvent) => unknown>;
  onWatch?: () => void;
}) {
  const s = step.state;
  const drawn = s.drawn?.seat === seat && step.kind !== "riichi" ? s.drawn.tile : undefined;
  const drawnForRiichi = step.kind === "riichi" && step.seat === seat ? s.drawn?.tile : undefined;
  const all = [...s.hands[seat]!];
  // A discard from the hand (tedashi) leaves a gap where the tile was, with this turn's drawn tile still apart on the
  // right; the hand closes up at the next step. A tsumogiri just loses the tile on the right. When it isn't known
  // which it was (a kai-log, native-log.md), neither: the drawn tile has merged and the row is closed up already.
  const ev = step.event?.type === "discard" ? step.event : undefined;
  const ownDiscard = step.kind === "discard" && step.seat === seat && step.tile !== undefined;
  const tedashi = ownDiscard && ev?.tsumogiri === false ? step.tile : undefined;
  const apart = drawn ?? drawnForRiichi ?? (tedashi !== undefined ? step.held : undefined);
  if (apart !== undefined) all.splice(all.lastIndexOf(apart), 1);
  if (tedashi !== undefined) all.push(tedashi);
  const sorted = all.sort(byKind);
  // Exactly one place is left empty, even when the hand still holds another of the discarded tile.
  const slotIndex = tedashi !== undefined ? sorted.indexOf(tedashi) : -1;
  // Open riichi (D-025): the shown tiles are face up to everyone whatever `open` says, and sit to the right of the
  // rest of the hand (from the holder's side). The tile kept apart (this turn's draw) can be one of them: right
  // after a riichi from the hand it is still there. The empty slot of the riichi discard is never a shown tile.
  const held = sorted.map((t, i) => ({ t, slot: i === slotIndex, shown: false }));
  const candidates = held.filter((x) => !x.slot);
  const mask = shownMask(apart !== undefined ? [...candidates.map((x) => x.t), apart] : candidates.map((x) => x.t), s.riichi[seat]?.open);
  candidates.forEach((x, i) => (x.shown = mask[i]!));
  const apartShown = apart !== undefined && mask[candidates.length] === true;
  const row = [...held.filter((x) => !x.shown), ...held.filter((x) => x.shown)];
  // Outlined only with "All hands" on, where everything is face up and the shown tiles need telling apart.
  const shownCls = handsOpen ? " shown" : "";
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
  const ronTile = winner && step.event?.type === "agari" && step.event.from !== seat ? step.event.winTile : undefined;
  return (
    <div class={`layer r${pos}`}>
      <div class="pbadge">
        <Picture url={picture} />
        <div>
          {onWatch ? (
            <button class="pname" onClick={onWatch} title={m.viewFrom(seatName(log, seat))}>
              <span class={`bwind ${wind === 0 ? "dl" : ""}`}>{m.wind(wind)}</span>
              <b>{seatName(log, seat)}</b>
            </button>
          ) : (
            <>
              <span class={`bwind ${wind === 0 ? "dl" : ""}`}>{m.wind(wind)}</span>
              <b>{seatName(log, seat)}</b>
            </>
          )}
          <HandFlags step={step} seat={seat} />
        </div>
      </div>
      {s.riichi[seat]?.accepted ? <div class="stick" title={m.riichiStick} /> : null}
      <div class="seatinfo" {...hover}>
        <span class={`wind ${wind === 0 ? "dl" : ""}`}>{m.wind(wind)}</span>{" "}
        {diffFrom !== undefined && diffFrom !== seat
          ? (() => {
              const d = s.scores[seat]! - s.scores[diffFrom]!;
              if (!Number.isFinite(d)) return <span>—</span>;
              return <span class={d > 0 ? "ahead" : d < 0 ? "behind" : ""}>{(d > 0 ? "+" : d < 0 ? "−" : "±") + Math.abs(d).toLocaleString("en-US")}</span>;
            })()
          : fmtPoints(s.scores[seat]!)}
      </div>
      <Pond pond={s.ponds[seat]!} lastDiscard={lastDiscard} />
      <div class="hand">
        <div class="concealed">
          {row.map(({ t, slot, shown }, i) =>
            open || shown || isUnknown(t) ? (
              <T key={i} t={t} cls={cls(t) + (slot ? " slot" : "") + (shown ? shownCls : "")} title={shown ? m.shownTile(longName(t)) : undefined} />
            ) : (
              <Back key={i} cls={"back" + (slot ? " slot" : "")} />
            ),
          )}
          {/* The drawn tile's place is always kept (empty when there's none), so the hand doesn't shift as tiles
            are drawn and discarded; a ron's winning tile goes there too. */}
          <span class="gap" />
          {ronTile !== undefined ? (
            <T t={ronTile} cls={`${pos === 0 ? "mine" : ""} fresh`} />
          ) : apart !== undefined ? (
            open || apartShown || isUnknown(apart) ? (
              <T
                t={apart}
                cls={cls(apart) + (step.kind === "draw" && step.seat === seat ? " fresh" : "") + (apartShown ? shownCls : "")}
                title={apartShown ? m.shownTile(longName(apart)) : undefined}
              />
            ) : (
              <Back cls="back" />
            )
          ) : open ? (
            <T t={0} cls={`${pos === 0 ? "mine" : ""} slot`} />
          ) : (
            <Back cls="back slot" />
          )}
        </div>
        <Melds melds={s.melds[seat]!} seat={seat} players={s.players} />
      </div>
      {step.callout && step.seat === seat ? <div class={`callout c-${step.callout}`}>{m.callout(step.callout)}</div> : null}
    </div>
  );
}

/** Irregular play on the badge (kai-log): the table's dead-hand ruling, and a hand count that's wrong for its melds. */
function HandFlags({ step, seat }: { step: Step; seat: number }) {
  const s = step.state;
  // At a win or draw the hands are as they ended; the count isn't news there.
  const issue = step.kind === "win" || step.kind === "result" ? undefined : handCountIssue(s, seat);
  if (!issue && !s.dead[seat]) return null;
  return (
    <span class="hflags">
      {s.dead[seat] ? <span class="hflag dead">{m.deadHand}</span> : null}
      {issue ? (
        <span class="hflag" title={m.countTip(issue.count, issue.expected)}>
          {issue.kind === "shouhai" ? m.shouhai(issue.count) : m.taahai(issue.count)}
        </span>
      ) : null}
    </span>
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
          cls={`${sideways ? "sideways" : ""} ${p.tsumogiri ? "tg" : p.tsumogiri === null ? "unsure" : ""} ${lastDiscard && p === last ? "latest" : ""}`}
          title={`${longName(p.tile)}${p.tsumogiri ? m.tsumogiriMark : p.tsumogiri === null ? m.unsureMark : ""}${p.riichi ? m.riichiMark : ""}`}
        />
      ))}
    </div>
  );
}

const flowerMeld = (m: Meld) => m.kind === "kita" && isFlower(m.tiles[0]);

export function Melds({ melds, seat, players }: { melds: Meld[]; seat: number; players: number }) {
  if (!melds.length) return null;
  return (
    <span class="melds">
      {/* Flowers are all alike: one tile and a count, where the first one was set aside. */}
      {melds.map((x, i) =>
        !flowerMeld(x) ? (
          <span key={i}>{meldTiles(x, seat, players)}</span>
        ) : i === melds.findIndex(flowerMeld) ? (
          <span key={i} class="flowers">
            <T t={FLOWERS[0]!} />
            <b>×{melds.filter(flowerMeld).length}</b>
          </span>
        ) : null,
      )}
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
  const side =
    added !== undefined ? (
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

/**
 * As Tenhou: a tile's side shows (below it on screen, toward the viewer) only where no tile sits right in front of
 * it, so rows in a pond meet at a seam and the nearest row, the hand and the wall keep their edge.
 */
function markLips(board: HTMLElement | null) {
  if (!board) return;
  const tiles = [...board.querySelectorAll<HTMLElement>(".t")].filter((t) => !t.closest(".result") && !t.classList.contains("slot"));
  const rects = tiles.map((t) => t.getBoundingClientRect());
  tiles.forEach((t, i) => {
    const r = rects[i]!;
    const covered = rects.some(
      (o, j) => j !== i && o.top >= r.bottom - 3 && o.top <= r.bottom + 3 && Math.min(r.right, o.right) - Math.max(r.left, o.left) > r.width * 0.3,
    );
    t.classList.toggle("lip", !covered);
  });
}

/**
 * A point stick as a small upright icon beside its count, as in Tenhou's centre: shorter and thicker than a real stick
 * so the dots read at text size. The 1000 riichi stick has one red dot; the 100 honba stick shows its centre dots as
 * two columns of three (Tenhou also drops two of the eight; people still read it as the 100 stick).
 */
function Stick({ kind }: { kind: "riichi" | "honba" }) {
  const dots =
    kind === "riichi"
      ? [<circle key="r" cx="5" cy="12" r="2.3" fill="#d32f2f" />]
      : [3.3, 6.7].flatMap((x) => [8.6, 12, 15.4].map((y) => <circle key={`${x},${y}`} cx={x} cy={y} r="1.15" fill="#222" />));
  return (
    <svg class="pstick" viewBox="0 0 10 24" width="8" height="19" aria-hidden="true">
      <rect x="0.5" y="0.5" width="9" height="23" rx="2.5" fill="#fbfbf7" stroke="#0003" />
      {dots}
    </svg>
  );
}

/** A player's badge picture; nothing when there's none or it won't load. */
function Picture({ url }: { url?: string }) {
  const [failed, setFailed] = useState<string | undefined>();
  if (!url || failed === url) return null;
  return <img class="pic" src={url} alt="" referrerpolicy="no-referrer" loading="lazy" onError={() => setFailed(url)} />;
}

/** For each tile of `hand`, whether it is one of the open-riichi tiles still held: exact copies (red fives) first. */
function shownMask(hand: Tile[], open: Tile[] | undefined): boolean[] {
  const mask = hand.map(() => false);
  if (!open) return mask;
  const left = [...open];
  for (const exact of [true, false])
    hand.forEach((t, i) => {
      if (mask[i]) return;
      const j = left.findIndex((o) => (exact ? o === t : kind(o) === kind(t)));
      if (j >= 0) {
        mask[i] = true;
        left.splice(j, 1);
      }
    });
  return mask;
}
