# Writing Kai files: kai-log and kai-review

Everything a program needs to write files Kai opens, without reading Kai's code. There are two formats:
- **kai-log**: a game, or part of one. Schema: [`schema/kai-log.schema.json`](schema/kai-log.schema.json).
- **kai-review**: a log with a reviewer's notes. Schema: [`schema/kai-review.schema.json`](schema/kai-review.schema.json).

Both are JSON. Kai is the static site at https://kai.jong.pro: nothing is uploaded, and every file opens in the
browser. Working examples are in [`data/logs/`](../data/logs): `shouhai-sample.kai-log.json` (irregular play and a
ruling), `chombo-sample.kai-log.json` (a hand ended by a chombo, then replayed) and `camera-sample.kai-log.json` (a
partly seen game).

The schemas check shape. Kai also replays every log as it opens it, and refuses one that can't be true (see
"What Kai refuses"). The error names the round, the event and the problem.

## kai-log

```json
{
  "format": "kai-log",
  "version": 1,
  "title": "Thursday league, table 3",
  "players": 4,
  "names": ["Aki", "Ben", "Chie", "Dan"],
  "rules": { "aka": [1, 1, 1], "length": "south", "start": 25000, "name": "WRC" },
  "source": { "platform": "otb", "date": "2026-12-14" },
  "rounds": [
    {
      "round": "E1", "honba": 0, "sticks": 0, "scores": [25000, 25000, 25000, 25000],
      "dora": "3p",
      "haipai": ["1129m345p678s133z", "2345m6789p1234s5z", "678m11p234s55z666z", "234m456p678s115s7z"],
      "events": ["0+3p", "0-9m", "1+7s", "1-5z", "2+7p", "2-7p*", "…"]
    }
  ],
  "final": [32000, 18000, 25000, 25000],
  "start": { "round": 0, "event": 0 }
}
```

| Field | | Meaning |
|---|---|---|
| `format`, `version` | required | `"kai-log"`, `1`. |
| `players` | required | `4` or `3` (sanma). |
| `rounds` | required | The rounds, in order. A partial game may hold only some. |
| `title` | | Becomes the review's title. |
| `names` | | One per seat, seat 0 first. Missing names show as "Seat 1", "Seat 2"… |
| `rules.aka` | | Red fives per suit, `[man, pin, sou]`. Default `[1, 1, 1]`. |
| `rules.length` | | `"east"` or `"south"`. |
| `rules.start` | | Starting points. |
| `rules.name` | | Free text naming the rule set. |
| `rules.nukidora` | | What players set aside for a dora: `"north"` (the default) or `"flower"`. See "Flowers and the shiro pocchi". |
| `rules.yakuhai` | | Tiles that are yakuhai for every player, per round: `{ "E": ["1z", "3z"] }`. See "Yakuhai for everyone". |
| `rules.honba` | | Points per honba counter: `{ "ron": 1500, "tsumo": 500 }`. `ron` is what the discarder pays, `tsumo` what each payer pays. Default `ron` 300 (200 in sanma), `tsumo` 100. |
| `source` | | `platform`: `otb` (the default), `tenhou`, `majsoul` or `other`. Also an `id` and a `date` (YYYY-MM-DD). |
| `final` | | Final points by seat. |
| `start` | | The step Kai opens on: `round` indexes `rounds`, `event` indexes that round's `events`. |

**Seats.** Seat 0 is East at the start of the game; then seats 1, 2, 3 counter-clockwise (South, West, North).
Seats keep their numbers for the whole game, as the dealer moves on. In sanma there is no seat 3.

**Lists by seat** (`names`, `scores`, `deltas`, `haipai`, `final`) have one entry per player, seat 0 first.

### Rounds

| Field | | Meaning |
|---|---|---|
| `round` | required | `E1`–`E4`, `S1`–`S4`, `W1`…, `N1`…; sanma has no `4`. The dealer is seat (number − 1): in `S2`, seat 1. |
| `haipai` | required | The deal, one mpsz string per seat: 13 tiles each, unless the deal itself was irregular. |
| `events` | required | Everything that happened, in table order (below). |
| `honba` | | Default 0. |
| `sticks` | | Riichi sticks on the table at the start. Default 0. |
| `scores` | | Points by seat at the start. Leave it out when unknown; Kai shows "—". |
| `dora` | | The first dora indicator, one tile. Later indicators are `dora` events. |

### Tiles: mpsz

`1m`–`9m`, `1p`–`9p`, `1s`–`9s`. Red fives are `0m 0p 0s`. Honors are `1z`–`7z`: East, South, West, North, White,
Green, Red. `0z` is the shiro pocchi and `1f`–`4f` are flowers (spring, summer, autumn, winter), for tables that use
them: see "Flowers and the shiro pocchi". A run of one suit shares its letter: `1129m345p678s133z`. Spaces are ignored. Any tile can be `?`, a
tile nobody saw.

Every tile or group of tiles is written this way, in tokens and objects alike: `"tile": "5m"`, `"own": "55m"`,
`"ura": "2m"`.

### Events

An event is a **token** (a short string) or an **object**. Tokens cover the common moves. Every event can also be
written as an object, so a generator may use objects throughout and get the same log. Tokens make it about half
the size, which matters in share links.

#### Tokens

A token is a seat digit, an action character, then tiles:

| Token | Meaning |
|---|---|
| `0+5m` | Seat 0 draws 5m from the wall. |
| `0^5m` | Draws from the dead wall. Needed only where the table doesn't imply it: a draw right after the seat's own kan or kita is a dead-wall draw anyway, so `+` there means the same. |
| `0-5m` | Discards 5m from the hand. |
| `0-5m*` | Discards the tile just drawn (tsumogiri). |
| `0-5m.` | From the hand, seen. Needed only after an unseen draw (see "Tiles nobody saw"). |
| `0-5mR`, `0-5m*R` | Discards 5m and declares riichi. |
| `1c34m` | Chii on the last discard, with 3m 4m from the hand. |
| `2p55m` | Pon on the last discard, with two 5m from the hand. |
| `2k555m` | Daiminkan (open kan) on the last discard. |
| `0a5550m` | Ankan (closed kan): the four tiles. |
| `0K5m` | Kakan (added kan): the tile added to the seat's pon of 5m. |
| `0f` | Sets aside a nukidora (sanma): a North, or a flower when `rules.nukidora` is `"flower"`. |

For `c`, `p` and `k`, the called tile and its giver are the last discard and the seat that made it. Name only the
caller's own tiles.

Note that `p` right after the seat digit is pon: `2p55p` is a pon of 5p.

#### Objects

`t` names the kind. All tiles are mpsz strings.

| `t` | Fields | Meaning |
|---|---|---|
| `draw` | `seat`, `tile`, `rinshan?` | A draw. `rinshan`: from the dead wall (default: right after the seat's kan or kita). |
| `discard` | `seat`, `tile`, `tsumogiri?`, `riichi?`, `open?` | A discard. `tsumogiri`: `true`, `false`, or `null` (not known). The default is `null` right after an unseen draw, else `false`. |
| `riichi` | `seat`, `tile`, `tsumogiri?`, `open?` | A riichi discard. `open`: open riichi, the tiles shown (they must be in the hand after the discard). |
| `call` | `seat`, `kind`, `called`, `from`, `own` | `kind`: `chi`, `pon` or `daiminkan`. For a call the token can't express (a tile that wasn't the last discard). |
| `ankan` | `seat`, `tiles` | Four tiles. |
| `kakan` | `seat`, `tile` | The tile added to the seat's pon. |
| `kita` | `seat`, `tile?` | Sets aside a nukidora. Default `4z`, or with flowers the one in the hand. |
| `dora` | `indicator` | A new dora indicator, where it was flipped: after a closed kan, or after the discard that follows an open or added kan. |
| `agari` | `seat`, `from`, `deltas`, `tile?`, `han?`, `fu?`, `points?`, `yaku?`, `ura?` | A win. `from` is who dealt in, or the winner for tsumo. `deltas`: each seat's point change, honba and riichi sticks included. `points`: the hand's value before honba and sticks (ron: the payment; tsumo: the total paid). `yaku`: `[{ "id": "riichi", "han": 1 }, …]` (ids below; 13 han per yakuman). `ura`: ura indicators. Two or three ron wins are one `agari` each. |
| `ryuukyoku` | `deltas`, `reason?`, `tenpai?` | A drawn round. `reason`: `exhaustive` (default), `yao9`, `kaze4`, `reach4`, `kan4`, `ron3`, `nm` (nagashi mangan), or other text, shown as written under "Hand ended". `tenpai`: the seats tenpai at an exhaustive draw. |
| `show` | `seat`, `tiles` | Tiles of the hand made known from here on (see "Tiles nobody saw"). |
| `deadHand` | `seat`, `why` | The table ruled the hand dead (agari houki): it can't win, and it is noten at an exhaustive draw. `why` is free text (`shouhai`, `taahai`, `wrong call`…). Put it where the table ruled, which may be after the mistake. |
| `penalty` | `deltas`, `why`, `ends?`, `seat?`, `text?` | Points changed outside a win (chombo and other penalties). `ends: true` ends the hand early, like an abortive draw; the next round in the file says how play went on. `seat`: who was penalised. `text`: what happened, in your words ("Mia H. calls a false ron"), shown as written. See "Chombo". |

**Riichi sticks** go in by themselves after a riichi discard, unless the declaring tile is won on. Don't write them.

**Kai doesn't check the results.** `deltas`, `han`, `fu` and `yaku` are shown as given; a win's shape isn't checked.
Kai counts a fully known winning hand itself and fills in only what the log leaves out, and only where its count
gives the same payment.

### Yaku ids

`menzen-tsumo` · `riichi` · `double-riichi` · `open-riichi` · `ippatsu` · `chankan` · `rinshan` · `haitei` ·
`houtei` · `pinfu` · `tanyao` · `iipeikou` · `seat-wind` · `round-wind` · `haku` · `hatsu` · `chun` ·
`chiitoitsu` · `chanta` · `ittsuu` · `sanshoku` · `sanshoku-doukou` · `sankantsu` · `toitoi` · `sanankou` ·
`shousangen` · `honroutou` · `ryanpeikou` · `junchan` · `honitsu` · `chinitsu` · `renhou` · `tenhou` · `chiihou` ·
`daisangen` · `suuankou` · `kokushi` · `daisuushii` · `shousuushii` · `tsuuiisou` · `ryuuiisou` · `chinroutou` ·
`chuuren` · `suukantsu` · `dora` · `ura` · `aka` (red fives) · `kita` (Norths set aside) ·
`flower` (flowers set aside) · `yakuhai:` and a tile, as in `yakuhai:3z` (everyone's yakuhai other than the round wind).

Count dora as one entry, `{ "id": "dora", "han": 2 }`, not one per tile. Another id is shown as written.

### Yakuhai for everyone

`rules.yakuhai` gives, for each round wind, the tiles that are yakuhai for every player:

- Tonshaba and nanpeiba: `{ "E": ["1z", "3z"], "S": ["2z", "4z"] }`. West is everyone's in the East round, North in the South round.
- North always a yakuhai: `{ "E": ["1z", "4z"], "S": ["2z", "4z"] }`.
- Any tile but a red five or a flower works: `{ "E": ["1z", "5p"] }`.

A list replaces that round's own wind, so include the wind if it still counts. A round you leave out keeps its wind.
Seat winds and dragons always count, so don't list dragons. A triplet of a listed tile is 1 han, on top of 1 for the
player's own seat wind; a pair is 2 fu and rules out pinfu.

### Flowers and the shiro pocchi

Some 3-player tables set aside flowers in place of Norths. Give `"rules": { "nukidora": "flower" }` and write the
flowers as `1f` `2f` `3f` `4f`. Kai shows them all as the same tile with a count, so if you don't know which one it was,
write any. A turn that sets one aside is `"0+2f", "0f", "0+5m", "0-5m*"`.

- The four flowers are added to the wall, so a 3-player round starts with 59 draws, not 55.
- North is an ordinary tile: it can't be set aside, and it is a yakuhai only if `rules.yakuhai` lists it.
- Each flower set aside is one dora, breaks ippatsu, and is replaced from the dead wall, like a North.
- A flower turned as an indicator makes each flower one more dora.
- A flower still in a hand counts as a tile of the hand but never helps it.

The **shiro pocchi** (`0z`) is a White with a dot, in place of one of the four Whites, so there is at most one. It is an
ordinary White, except when its holder draws it in riichi: then it is a wild card, and a tsumo on it counts as whichever
winning tile scores most. Write that win with `"tile": "0z"`.

### Irregular play

Write what happened, in the order it happened. Kai works out each hand from the events and doesn't enforce turn
order:
- **Shouhai** (too few tiles): a discard with no draw before it, as in `"0-9m", "1-4m"` (seat 1 never drew).
- **Taahai** (too many): two draws in a row, `"2+7p", "2+3s"`.
- Out-of-turn draws and discards, calls on the wrong tile (as a `call` object): all allowed.

Kai shows a wrong count on the player's badge ("Shouhai: 12 tiles") and turns its hand calculators off for that hand.
The ruling is yours to write: add `deadHand` and `penalty` events as the table ruled. Kai applies no rule set's
penalty itself.

### Chombo

A chombo that ends the hand is a `penalty` with `ends: true`, where the table stopped play:

```json
{ "t": "penalty", "seat": 2, "why": "chombo", "text": "Mia H. calls a false ron",
  "deltas": [5000, 2000, -8000, 2000], "ends": true }
```

- Kai's card reads "Hand ended: chombo", with `text` under it and the point changes. The step's line is `text`.
- **Give riichi sticks back in `deltas`.** A stick put out this round is already off its owner's score; the table
  usually returns it. Above, East had declared riichi: East's +5000 is 4000 from the penalty and 1000 back. The
  next round's `scores` should then match.
- **Rounds may repeat.** If the hand is replayed, write it again with the same `round` and `honba`. Its step ids
  get `~2` (`E1-0~2.5`), so they stay apart from the first play's.
- **In a tenhou.net/6 log** write the words as the result's reason, with the point changes:
  `["Mia H. calls a false ron", [5000, 2000, -8000, 2000]]`. Kai shows "Hand ended" with the reason under it. Don't
  use `流局`, which is an exhaustive draw. Tenhou's own viewer may not show an unknown reason well.

### Tiles nobody saw

A log may hold only what someone saw, such as a camera on two hands and the ponds:
- **`?` stands for an unseen tile** in `haipai` (`"?????????????"`, or `"1129m?????????"` for a partly seen hand),
  in draws (`2+?`), and in dora and ura indicators.
- **Write a draw for every turn**, `2+?` if unseen, so hand counts stay right.
- **A known discard** comes from the known tiles if it is among them. Otherwise it uses up one `?`. A tsumogiri
  after an unseen draw uses up the drawn `?`.
- **Tsumogiri after an unseen draw:** `2-1z` means not known, `2-1z*` tsumogiri, `2-1z.` from the hand.
- **`show`** turns `?` tiles into the tiles named, from that event on. Tiles already known count toward it, so
  the whole hand may be given. A win from a hand that isn't fully known needs a `show` before the `agari`, or Kai
  won't count the hand.
- **At an exhaustive draw** with unseen tiles in some hand, give `tenpai`; Kai can't work it out.
- **Partial games:** leave out unknown `scores` and `final`, and give only the rounds you have. A round may stop
  without a result; Kai shows "The log ends here".
- **One scenario:** a single mostly-`?` round up to the position, with `start` pointing at it. Discards before it
  can be in any order that fits the ponds.

### What Kai refuses

- A token or object it can't read.
- A known tile discarded or called from a hand that doesn't hold it and has no `?` left to stand for it.
- A `kakan` with no pon of that tile.
- A `c`, `p` or `k` token when there is no discard to call, or the caller's own discard.
- A round's only `agari` that gives `points` whose winner's delta isn't `points` + honba + riichi sticks
  (honba: `honba` × `rules.honba.ron` for a ron, × `rules.honba.tsumo` × (players − 1) for a tsumo; sticks: 1000
  each, those at the start plus any declared this round). With two or three rons this isn't checked: who takes the
  honba and sticks is the table's rule.
- A second shiro pocchi (`0z`), or a fifth flower.
- A flower (`1f`–`4f`) without `rules.nukidora` `"flower"`, or a North set aside with it.
- More than 4 known copies of a tile on the table (hands, ponds, melds, indicators), or more red fives than
  `rules.aka`.
- A seat that doesn't exist; `haipai`, `scores` or `deltas` with the wrong number of seats; a `round` that doesn't
  exist (`E4` in sanma); `version` other than 1.

## kai-review

A review is a log plus notes. Kai saves and shares reviews in this form:

```json
{
  "format": "kai-review",
  "version": 1,
  "title": "Shouhai at the league",
  "reviewer": "Coach",
  "created": "2026-12-17",
  "pov": 1,
  "handsOpen": true,
  "log": { "format": "kai-log", "version": 1, "…": "…" },
  "annotations": [
    { "id": "a1", "step": "S2-1.2", "kind": "large", "text": "You discarded **without drawing**: [4m] left a 12-tile hand.",
      "preferred": { "action": "skip call" }, "widgets": [{ "kind": "efficiency" }] }
  ],
  "players": [{ "name": "Aki" }, { "name": "Ben", "picture": "https://example.com/ben.png" }]
}
```

| Field | | Meaning |
|---|---|---|
| `format`, `version` | required | `"kai-review"`, `1`. |
| `log` | required | A kai-log, a tenhou.net/6 log (as Tenhou's viewer exports it), or `{ "mjlog": "<Tenhou mjlog XML>" }`. |
| `title`, `reviewer` | | Text. |
| `created` | | YYYY-MM-DD. |
| `pov` | | The reviewed seat. Default 0. |
| `handsOpen` | | Open every hand at the start. Default false. |
| `annotations` | | The notes (below). Default none. |
| `players` | | Per seat: `name` (at most 40 characters), `picture` (an https URL of at most 500 characters). |

**Notes.** Each note has:
- `id`: unique within the review (`a1`, `a2`…).
- `step`: where the note goes (below).
- `kind`: `small`, `medium` or `large` (how big the mistake was), or `good`.
- `text`: blank lines separate paragraphs, `**bold**` and `[text](https://…)` work, and tile names show as tiles:
  bare `4p` or `0m`, or bracketed groups `[456s]`, `[E]`, `[Wh]`.
- `preferred` (optional): `{ "tile": "9p" }` or `{ "action": "call" | "skip call" | "riichi" | "dama" }`. A tile is
  mpsz or a name: `E S W N Wh Gr Rd`.
- `widgets` (optional, default none): calculators computed live at that step, `{ "kind": "efficiency" }` or
  `{ "kind": "value" }`. The danger widget (`"danger"`) was dropped; Kai still opens files with it, without the widget.

Put notes on the reviewed player's decisions: its discards, calls, kans, kita and wins, and other players' discards
it could have called or ronned. Kai shows a note at any step, but its editor adds them only there. A note whose
`step` isn't in the log is left out without an error, so check the ids.

### Step ids

A step id is `<round>-<honba>.<event>`, with an `a` or `b` suffix where a step has two halves:
- `S2-1` is the start of S2, 1 honba.
- `S2-1.2` is event 2 of that round: the index in the kai-log's `events`, counting from 0.
- A riichi discard is `…a` (the call, tile still in hand) and `…b` (the tile in the pond).
- A win is `…a` (the call, hand opened) and `…b` (the result).
- A round the log stops in ends with `S2-1.end`.
- A round played again with the same round and honba (a hand replayed after a chombo) adds `~2`, `~3`…:
  `E1-0~2.5`.
- `dora` events have no step of their own.

For a tenhou.net/6 or mjlog log the event index counts Kai's own events, which differ from the file. Take step ids
from Kai for those.

## Opening files in Kai

- **Drop or paste** a file on Kai's home screen.
- **A link to a log:** `https://kai.jong.pro/#json=<the kai-log JSON, percent-encoded>&tw=<seat>`, as Tenhou's viewer
  links work. `tw` is the seat to view from. The log opens as a new review.
- **A link to a review:** `https://kai.jong.pro/#r=<code>`, optionally `&s=<step id>` to open on a step. The code
  is the review's JSON, compressed with raw deflate (no zlib header), then base64url-encoded without padding:

  ```python
  import base64, json, zlib
  def review_link(review: dict, step: str | None = None) -> str:
      c = zlib.compressobj(9, zlib.DEFLATED, -15)
      raw = c.compress(json.dumps(review, ensure_ascii=False, separators=(",", ":")).encode()) + c.flush()
      code = base64.urlsafe_b64encode(raw).decode().rstrip("=")
      return "https://kai.jong.pro/#" + (f"s={step}&" if step else "") + "r=" + code
  ```

  ```js
  // Browser or Node 18+.
  async function reviewLink(review, step) {
    const bytes = new TextEncoder().encode(JSON.stringify(review));
    const raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    let bin = "";
    for (const b of raw) bin += String.fromCharCode(b);
    const code = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return `https://kai.jong.pro/#${step ? `s=${step}&` : ""}r=${code}`;
  }
  ```

  A hanchan with notes comes to a few KB.

## Checking your output

Validate against the schemas with any JSON Schema 2020-12 validator, for example:

```sh
npx ajv-cli validate --spec=draft2020 -s docs/schema/kai-log.schema.json -d my-log.json
npx ajv-cli validate --spec=draft2020 -s docs/schema/kai-review.schema.json -r docs/schema/kai-log.schema.json -d my-review.json
```

For the replay checks, open the file in Kai. Within this repo:

```ts
import { parseKaiLog, buildSteps } from "@kai/engine";
const log = parseKaiLog(JSON.parse(text)); // throws with the round, event and problem
const steps = buildSteps(log);             // steps[i].id are the step ids
```
