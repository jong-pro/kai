# Kai's own log format (`kai-log`)

Status: Accepted and built (2026-12-17, D-030). For anyone writing kai-logs: the reference is
[`docs/kai-log.md`](../kai-log.md) and the schema [`docs/schema/kai-log.schema.json`](../schema/kai-log.schema.json).
Code: `packages/engine/src/ingest/kailog.ts`. Samples: `data/logs/*.kai-log.json`.

## Why
Kai should record what happens at a real table, including irregular play: shouhai (少牌, too few tiles), taahai
(多牌, too many), a missed draw, a double draw, a chombo. tenhou.net/6 can't hold these. It never records whose turn
it is: each seat has a list of draws and a list of discards, and the reader takes one draw, then one discard, per
seat in turn (`packages/engine/src/ingest/tenhou6.ts`). A skipped or doubled draw shifts every later entry for that
seat. The `kai` side key (D-025) can't fix that while Tenhou's viewer still plays the log.

The engine already has a record that can hold such a game: `GameLog` (`packages/engine/src/log.ts`), one list of
events per round in table order, each naming its seat. `kai-log` is that record written to a file, plus events for
the table's rulings.

## Owner's answers (2026-12-16)
- Common events are short text tokens, not JSON objects.
- Kai records the table's ruling (dead hand, penalty). It doesn't apply any rule set's shouhai or taahai policy itself.
- Tiles are written in mpsz.
- The wall order is not recorded. It causes too many problems for now.

## The file
```json
{ "format": "kai-log", "version": 1, "title": "Shouhai sample",
  "players": 4, "names": ["East", "South", "West", "North"],
  "rules": { "aka": [1, 1, 1], "length": "south", "start": 25000 },
  "source": { "platform": "otb", "date": "2026-12-14" },
  "rounds": [
    { "round": "S2", "honba": 1, "sticks": 0, "scores": [31000, 22000, 25000, 22000],
      "dora": "3p",
      "haipai": ["1129m345p678s133z", "2345m6789p1234s5z", "678m11p234s55z666z", "234m456p678s115s7z"],
      "events": [
        "0+3p", "0-9m", "1-4m",
        "2+7p", "2-7p*",
        "3+4s", "3-7zR",
        "0+2s", "0-2s*",
        { "t": "deadHand", "seat": 1, "why": "shouhai" },
        "1+5s", "1-5s*",
        "2+6s", "2-6s*",
        { "t": "agari", "seat": 3, "from": 2, "tile": "6s", "deltas": [0, 0, -12300, 13300], "han": 6, "fu": 30,
          "points": 12000, "yaku": [ … ], "ura": "2m" }
      ] } ],
  "start": { "round": 0, "event": 2 } }
```

South (seat 1) discards without drawing (`1-4m`, event 2): from then on its hand holds 12 tiles. The table rules it
dead at event 9. The file is `data/logs/shouhai-sample.kai-log.json`; its numbers come from the engine.

- **Top level.** `players` is 3 or 4; `names` has one name per seat. `rules`:
  - `aka`: red fives per suit, m p s;
  - `length`: `east` or `south`;
  - `start`: starting points;
  - `name`: optional free text naming the rule set;
  - `nukidora`: `north` (the default) or `flower` (D-039): what sanma players set aside;
  - `yakuhai`: per round wind, the tiles that are yakuhai for every player (D-041); default the round wind;
  - `honba`: optional points per honba counter, `{ "ron": 1500, "tsumo": 500 }` (`ron` from the discarder, `tsumo`
    from each payer); default 100 from each payer, so 300 a ron (200 in sanma). Tables differ: 300 or 1500 a ron
    (D-031). The result card uses it to take the honba back out of the payout.

  `source.platform` is `otb`, `tenhou`, `majsoul` or `other`. It can also carry an `id` and a `date`. `final` holds
  the final points, when known.
- **Rounds.** `round` is a round name (`E1`…`W4`; sanma has no `4`). The dealer follows from the round name. Each
  round also has:
  - `honba` and `sticks` (riichi sticks on the table at the start);
  - `scores` at the start;
  - `dora`, the first indicator; later indicators come as events;
  - `haipai`, one mpsz hand per seat, of any length. A 12-tile deal is a shouhai from the start.
- **Tiles: mpsz.** `1m`–`9m`, `1p`–`9p`, `1s`–`9s`; red fives `0m 0p 0s`; honors `1z`–`7z` (E S W N, white, green,
  red); the shiro pocchi `0z` (D-040); flowers `1f`–`4f` (D-039). A run of tiles shares its suit letter: `1129m345p`. Every tile or group of tiles is one mpsz string, in
  tokens and objects alike (`"own": "55m"`, `"ura": "2m"`). Notes keep their own tile names (`Wh`); only the log
  uses mpsz.

## Events
**Tokens** cover the common moves. A token is a seat digit, then an action character, then tiles in mpsz:

| Token | Meaning |
|---|---|
| `0+5m` | draws 5m from the wall |
| `0^5m` | draws 5m from the dead wall (after a kan or kita) |
| `0-5m` | discards 5m from the hand |
| `0-5m*` | discards the tile just drawn (tsumogiri) |
| `0-5mR` | discards 5m and declares riichi (`*R` when tsumogiri) |
| `1c34m` | chii on the last discard, using 3m 4m from the hand |
| `2p55m` | pon on the last discard, using two 5m |
| `2k555m` | daiminkan on the last discard |
| `0a5550m` | ankan |
| `0K5m` | kakan: adds 5m to an existing pon |
| `0f` | sets aside a nukidora (sanma): 4z, or the flower in the hand (D-039) |

For chii, pon and daiminkan, the called tile and its giver are the last discard and the seat that made it.

**Objects** (`t` names the kind) cover everything else. Every event can also be written as an object (`draw`,
`discard`, `ankan`, `kakan`, `kita` too), for generators that find that easier; tokens are shorthand:
- `{ "t": "riichi", "seat": 0, "tile": "5m", "tsumogiri": false, "open": "345s" }`: open riichi with the
  tiles shown (D-025's rules, held in place instead of in a side key).
- `{ "t": "call", "seat": 1, "kind": "pon", "called": "5m", "from": 3, "own": "55m" }`: a call that doesn't
  fit the token rule, such as a call on a tile that wasn't the last discard.
- `{ "t": "dora", "indicator": "7s" }`: a new dora indicator.
- `{ "t": "agari", … }` and `{ "t": "ryuukyoku", … }`: the round's result. They keep the fields `GameLog` has today,
  tiles in mpsz, with the point changes written out (`deltas`). Two or three ron wins are one `agari` each.
- `{ "t": "deadHand", "seat": 1, "why": "shouhai" }`: the table rules the hand dead (agari houki). `why` is free text
  (`shouhai`, `taahai`, `wrong call`…). It goes where the table ruled, which may be later than the mistake.
- `{ "t": "penalty", "deltas": [-12000, 4000, 4000, 4000], "why": "false ron", "ends": true }`: points changed outside
  a win (chombo and other penalties). `ends: true` ends the round; the next round in the file says how play went
  on (the same hand replayed, or the next). An optional `text` gives what happened in the table's words ("Mia H.
  calls a false ron"). With `ends`, the card reads "Hand ended: <why>", with `text` under it (D-032).

**The riichi stick** goes in by itself after a riichi discard, unless the declaring tile is won on. There is no stick
event to write.

**Step ids** (what notes in a review point at) count the file's own events: `S2-1.2` is event 2 of the round S2,
1 honba. A riichi or a win has two halves, `a` and `b`; a round the log stops in ends with `.end`.

## Unknown tiles and partial logs
Owner, 2026-12-16: a record may hold only what someone could see, such as a fixed camera that shows two hands and
the ponds. Kai should still share that game, or one scenario from it, as far as it is known. Building such logs
by hand in Kai (a scenario builder) is parked, but the format leaves room for it.

- **`?` is a tile nobody saw.** It can go wherever a tile goes: `haipai` (`"?????????????"`, or `"1129m?????????"`
  when part of the hand is known), draws (`1+?`), dora and ura indicators. Discards and calls are usually seen, but
  `?` is allowed there too.
- **Turn order still comes from the events.** A seat whose tiles are unknown still writes `1+?` for every draw, so
  hand counts stay right and shouhai or taahai can still be spotted.
- **A known discard from a partly known hand** comes from the known tiles if it is among them. Otherwise it uses up
  one `?`. Copy limits count only known tiles.
- **Revealing tiles.** `{ "t": "show", "seat": 1, "tiles": "234p" }` turns `?` tiles into the tiles named, from
  that step on. Tiles already known count toward it, so a whole hand can be shown. It covers a hand opened at a win or at an exhaustive draw, and tiles shown by mistake (見せ牌). An
  `agari` from a hand that isn't fully known needs a `show` first. Kai doesn't fill in earlier steps from what a
  later `show` reveals.
- **Tsumogiri may be unknown.** After a `?` draw, a camera may not show whether the discard was the drawn tile. A
  plain discard (`1-5m`) then means "not known". `*` still means tsumogiri, and a `.` suffix (`1-5m.`) means
  "from the hand, seen". After a known draw, a plain discard means "from the hand", as above.
- **Partial games.** `rounds` may hold any subset of the game's rounds. `scores` and `final` may be left out when
  unknown. A round may stop without a result (the recording ends there); Kai shows "The log ends here".
- **Scenarios** are partial logs too: one round, mostly `?`, from the deal up to the position of interest, plus a
  top-level `"start": { "round": 0, "event": 41 }` naming the step the viewer opens on. There is no separate
  "position" format. A scenario builder would produce these: it fills the earlier turns with `?` draws and the
  ponds' discards, in an order it makes up. If writing all that out turns out to be too heavy, a `snapshot` round
  start (hands, ponds, melds) can be added in a later version without changing anything else.

**In Kai:**
- `?` tiles are drawn as tile backs with a circled question mark in the middle (the mark below, larger). That sets
  them apart from hidden tiles, and they stay that way with "All hands" on.
- Efficiency, value and ron or call chances need the whole hand. For a hand with any `?` they say "Hand not fully
  known". Points not given show as "—".
- A review can be on any seat. Notes still go on that seat's decisions, which may have unknown tiles.
- **A discard not known to be tsumogiri or from the hand** (owner, 2026-12-17). Each step is a still frame, and
  today a discard shows its source in the hand and in the pond. A discard from the hand leaves a gap where the tile
  was, with the drawn tile still apart on the right. A tsumogiri loses the tile on the right and is dimmed in the
  pond. An unknown discard shows neither:
  - **Hand:** the drawn tile merges into the hand and the row closes up at once, one tile shorter, with no gap and
    nothing kept apart.
  - **Pond:** full brightness, with a small circle holding a question mark on one corner of the tile. The tooltip
    adds "(not known whether tsumogiri)".
  - **Step text:** "West discards 5m", with no tsumogiri wording either way.
  - **Widgets:** unchanged.

## Checking a log
- **Rejected, with an error naming the round, the event and the tile:** a token or object Kai can't read; discarding
  or calling with a known tile that isn't in the hand and with no `?` left to stand for it; more than 4 copies of a
  known tile (or more red fives than `rules.aka`); a seat number that doesn't exist; a round's only win that gives
  `points` when the winner's delta isn't `points` + honba (at `rules.honba`) + riichi sticks.
- **Accepted and marked:** a hand whose count is wrong for its melds (shouhai or taahai), a draw or discard out of
  turn, two draws in a row. The step shows the count: "Shouhai: 12 tiles", "Taahai: 15 tiles".
- **Kai doesn't rule.** Only a `deadHand` or `penalty` event changes anything. Rule sets disagree on the penalty, so
  Kai shows what happened and what the table ruled.

## Effects in Kai
- **Wrong tile count or dead hand:** the badge carries "Shouhai: 12 tiles" (or taahai) and "Dead hand". Efficiency,
  value and ron chances say "Irregular hand" or "Dead hand" instead of showing numbers: the engine's shanten and value
  assume 13 or 14 tiles, and would otherwise show plausible but wrong figures.
- **Rulings are steps:** a `deadHand`, a `show` and a `penalty` each get a step with its own line ("South's hand is
  ruled dead (shouhai)"; a penalty's `text` when given). A penalty shows a result card with the point changes.
- **A hand ended early** (D-032): a `penalty` with `ends`, an abortive draw, or a draw reason Kai doesn't know (a
  tenhou.net/6 log can hold only text there). The card's heading is "Hand ended" (途中終了), with the abort's name
  ("Hand ended: nine terminals", 途中流局：九種九牌), the penalty's `why`, or nothing, and the table's words under
  it. Riichi sticks returned at a chombo go in `deltas`, so scores carry on into the next round. A replayed hand
  repeats its round and honba; its step ids get `~2`.
- **Dead hand:** no ron or tsumo chance is offered, and at an exhaustive draw the seat is noten whatever its tiles.
- **Opening:** a kai-log opens wherever a log does: dropped or pasted on the home screen, in a review's `log`, or
  in a `#json=` link. A review keeps its log in the form it came in, so tenhou.net/6 reviews stay playable in
  Tenhou's viewer. The engine can write any log as a kai-log (`toKaiLog`); nothing in the viewer does yet.
- **Share links:** measured on the two Mahjong Soul hanchan in `data/logs` (2026-12-16). Deflated, the token form is
  as small as tenhou.net/6 (3.1 KB vs 3.2 KB, 2.5 KB vs 2.5 KB). JSON objects for every event came out 1.85× larger.

## Not in v1
- Wall order (owner: too many problems for now). Draws carry their own tile, and the dead-wall draw is marked with
  `^`, so no wall is needed.
- A transcription editor for over-the-board games. The format is meant to be typed by hand until there is one.
- A scenario builder (owner: parked, 2026-12-16). It would write ordinary partial `kai-log` files (above), so it
  needs no format change.
- A `snapshot` round start, if scenarios written as events turn out too heavy.
- Filling in earlier `?` tiles from what a later `show` reveals.
- Export to tenhou.net/6 (only possible for a log without irregularities, with open riichi in the `kai` key).
- A "Save as kai-log" in the viewer.
