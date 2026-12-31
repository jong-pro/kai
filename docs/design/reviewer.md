# Kai reviewer: a log viewer with human annotations

Status: Accepted (2026-12-07) — supersedes the rule-based review (architecture.md pipeline, principle packs,
principles.md as detectors, eval-set scoring) once accepted.

## Goal
A static web app at **kai.jong.pro** (GitHub Pages, D-023), that opens any tenhou.net/6 log and lets a human reviewer annotate it
the way an AI review is annotated. It works offline, with no accounts, no database and no server.

- **View mode:** steps through the game the way Tenhou's own viewer does. Annotations are ranked small, medium or
  large; the viewer can jump between them, or only those above a chosen size, just as with an AI review.
- **Edit mode:** the reviewer attaches feedback to any step. Into each note they can insert calculator widgets:
  efficiency and value (six-block dropped, D-028; danger dropped, D-033). Those are computed from the position, never typed by hand.
- **Sharing:** the review is one JSON file (the log plus the annotations). The reviewer downloads it and sends it;
  the reader opens it in their own browser. A share link that carries the whole review inside the URL also works
  without any server (see "Sharing").

Kai no longer judges play itself. The calculators stay because they back up a human's argument: "9m keeps 20
live tiles; 4p keeps 12" is a widget, not a rule.

## What stays, what goes
| Keep (packages/engine) | Remove |
|---|---|
| `tiles`, `log`, ingest (tenhou.net/6 JSON, Tenhou mjlog XML), `replay` | `analyze/` (evidence, packs, decisions, cases), `packs/`, CEL and YAML dependencies |
| `shanten`/`efficiency`/`ukeire`, `danger` (facts, RiichiBook ranks, RMS %; not shown in the app since D-033) | `principles.md`, `principle-packs.md`, `eval-set.md` results → marked Superseded (kept in history) |
| `value`/`yaku`/`context` (result screens, tenpai values in widgets) | Report mockup (`docs/design/mockups/`) |
| Tile art (`assets/tiles`), the owner's reviews in `data/reviews` (become sample reviews) | MCP server plans (D-010/D-016): dropped (owner, 2026-12-07); the engine stays pure TypeScript, so it could return |

## Stepping (Tenhou-viewer feel)
The game is a list of **steps**. Each step is a stopping point: it can be shown, screenshotted, linked to and
annotated. Within a round:

| Event | Steps |
|---|---|
| Round start | 1: all starting hands, dora indicator, scores |
| Draw | 1: the tile appears apart at the right of the hand |
| Discard | 1: the tile goes into the pond (tsumogiri shown dimmed) |
| Riichi | 2: **"Riichi"** callout with the tile still in hand → the declaration tile goes in sideways. The stick appears with the next step if nobody rons (Tenhou's order) |
| Chi / pon / open kan | 1: **"Pon"** (etc.) callout, the meld forms, the called tile leaves the pond |
| Closed kan, added kan, kita | 1: callout and meld; a new dora indicator shows with it |
| Ron / tsumo | 2: **"Ron"** callout with the winner's hand opened → result: yaku, han/fu, points, score changes (the hand value calculator checks the platform's numbers) |
| Draw (ryuukyoku) | 1: tenpai hands opened, score changes |

A double ron gives each winner their own pair of steps. Step ids are stable and readable: `E2-0.37b` means the
round, the event index within it, and a sub-step letter. The URL hash holds the current step, so any point in the
game is a link.

Each step has a one-line description ("East discards 4p"). On the reviewed player's discards it carries the turn's
shanten change ("2 shanten → 1 shanten": the hand at the start of the turn against after the discard). Clicking the
step id lists the reviewed player's actions in the round ("draw 4p discard 9m", "draw 2s riichi discard 5m",
"pon E discard 1p", "tsumo 3m", "ron 7p"), each badged with its shanten change when there is one, **tenpai** when the turn reached tenpai, and **tenpai
declined** when another cut would have been tenpai and the actual one isn't; picking one jumps there (owner,
2026-12-07).

Navigation, as in Tenhou's viewer and killer_mortal_gui:
- ← / → or the mouse wheel over the table: previous / next step. A left click on the table is the next step (owner,
  2026-12-23).
- ↑ / ↓: previous / next turn of the viewed seat (skips other players' steps).
- PgUp / PgDn: previous / next round. A round list jumps anywhere.
- N / P: next / previous annotation at or above the size filter (small+, medium+, large only).

## The table
The layout follows killer_mortal_gui: four hands around a centre square with ponds, round, wall count, sticks and
honba, dora indicators, seat winds and scores. Riichi and called tiles are sideways. The viewed seat sits at the
bottom. Calls sit in each player's right corner, the first call in the corner and later ones to its left, as at
the table (owner, 2026-12-14).

**Hands:** by default only the viewed seat's hand is open, so the reader sees what the player saw (owner,
2026-12-07). A toggle opens all hands, as in Tenhou's viewer; a review can save either default.

**Tiles** (owner, 2026-12-08): light 3D on the table and result panel, in CSS only, as if seen from the bottom of
the screen. Each tile's box holds its face and its thickness on the side nearest the viewer: the ivory body, then a
thin strip of the red back (hidden tiles: glossy red back, then ivory). The edge sits inside the box, so pond rows
never overlap, and a sideways tile shows the same thickness along its long side. Faint gloss, small shadow. Small
tiles in widgets and menus stay flat.

## Players
Accepted (owner, 2026-12-08). Each player has a badge hugging the left end of their hand, turned to face them like
their tiles, as in M-League's viewer: no box, the wind and name on one line, with the picture (76px, as large as
Ron2's) above them when one is set. Pictures stay upright for the viewer at every seat, as M-League's do. The opposite player's wind and name
are turned right side up as well; the side players' read sideways. The centre box keeps each player's wind and score only, larger; hovering it shows score differences.
- **Edit → Game details → Players:** per seat, a display name (blank keeps the log's) and a picture URL. Saved in the review
  (`players`) and so in share links; the log is untouched. Names up to 40 characters; pictures `https://` only, up
  to 500 characters, loaded with no referrer, falling back to the initial if they don't load.
- **Privacy:** pictures load from their own sites whenever anyone opens the review or its link, so those sites see
  the visit. Kai sends them nothing else.
- **Short links** (D-024, opt-in: the Share popup's "Shorten URL"): the same hash stored at log.jong.pro under a
  code, shared as `l.jong.pro/<code>` → `kai.jong.pro/#l=<code>`. The only time a review leaves the browser.
- **Where a link opens** (owner, 2026-12-23): at the review's first note in game order, or the beginning when it has
  none. A link made with "Link to this specific move" ticked opens at that move instead.
- **Share links** carry the whole review (deflated, base64url, in the URL's `#`, never sent to a server): a whole
  game is about 3,500–4,500 characters, four names and pictures add about 260, notes add more. Browsers take far
  longer URLs (Chrome 2 MB); the practical limit is where links get pasted: chat apps often cap a message at
  about 2,000 characters (Discord), which a whole-game link already exceeds; the Share popup says so, and a short
  link fits anywhere. Measured 2026-12-10: a hanchan with 10–18 detailed notes is 8,300–9,000 characters, each note
  about 250–450. gzip would not help (the same deflate plus a header); Brotli was about 15% shorter but browsers'
  built-in compression doesn't offer it everywhere yet.

## Camera (whose seat you watch from)
Status: Accepted and built (2026-12-14, D-027); mockups on the owner's private claude.ai canvas "Kai camera control
mockups".
The camera is the seat at the bottom of the table. It is separate from the reviewed player: D-021 stands, so notes,
widgets and "Add note" stay on the reviewed player's decisions, whatever the camera shows.
- **Turning it:** click a player's name on the board (tap on phones) to watch from that seat, in viewing and
  reviewing alike. The table turns so that seat is at the bottom, its hand face up; the others stay hidden unless All
  hands is on. Hovering a name shows "View from <name>".
- **In a review**, while the camera is off the reviewed player, a slim bar over the board says "Viewing from
  <name>" with **Back to <reviewed player>**.
- **Notes turn it back:** arriving at a noted step by any route (stepping, the note list, N/P, the timeline) turns the
  camera back to the reviewed player, since the note is about their decision.
- **Without a review**, the camera seat is also the seat ↑/↓, the action list and the shanten badges follow.
- **Kept where:** the camera is view state, not part of the review: links keep it as `tw` (as Tenhou's), and a
  review opens on its reviewed player.

## Viewing and reviewing
Status: Accepted and built (2026-12-10, D-026); mockups on the owner's private claude.ai canvas "Kai viewing vs
reviewing layout".
- **Viewing a log** (no notes, not editing): no notes UI at all. The board scales to fill the window below the
  header, above the timeline, step buttons and step line, which stay at its width (as Tenhou's viewer fills the
  window). Phones keep the width-scaled board.
- **Reviewing** (the review has notes, or Review was pressed): the notes UI moves into a drawer, 420px on the right
  on desktops and a sheet under the step buttons on phones: note count and reviewed seat (a picker while editing),
  note filter, the note index, the notes or editor for this step and the key line. It hides to an edge tab ("‹ Notes
  N") and the board grows back; it opens again with each review.
- **Header:** the logo goes home. **Review** (accented) starts editing notes; while editing the header shows
  Editing, Edit, Cancel and Save. **Edit** opens Game details: title, reviewer, each player's name and picture (URLs
  only, no uploads: pictures can be hosted on imgur and the like; owner, 2026-12-10). Later, the place for felt
  colours, tile backs and a tile face set with Arabic numerals. **Share** is one button with a share icon (outside
  the ☰ menu on phones), opening a popup after Google Forms' send-link tab: the long link and its length (flagged
  when too long for a Discord message), **Shorten URL** for an l.jong.pro link, **Link to this specific move: <step>** (off
  by default; owner, 2026-12-23), **Copy**, and a line on what
  shortening stores. Download and Open… are gone from the header.
- **Copy as a tenhou.net/6 log** (D-038), in the Share popup: the game alone as JSON, under the names the review shows.
  Open riichi becomes riichi (its 2 han kept, so the score still adds up). The button is dimmed, with the reasons and
  the hands on hover (or in the popup on a tap), when a game has unseen tiles, shouhai or taahai, a riichi or win on
  seven pairs with four of a kind, flowers (D-039), a win on the shiro pocchi as a wild card (D-040), a dead hand or mid-hand penalty, missing scores or result, or out-of-turn play. A
  chombo that ends the hand is written as the result's reason (docs/kai-log.md). Final scores are left out unless the
  game came as a tenhou.net/6 log, which is copied as it was.
- **Home** (replaces the open screen): "The ultimate mahjong log viewer, with support for human reviews and
  annotations. Import a log, mark it up with progress saved on your local device, and share it back out." An import
  box (paste a link, game id or log; choose or drop a file), a three-step strip (Import · Mark it up · Share), Your
  reviews, samples, and a jong.pro footer; "Back to <review>" when one is open. Phones drop the strip. A shared link
  still opens its game directly.

## Phones (portrait)
Status: Accepted and built (2026-12-09); mockups on the owner's private claude.ai canvas "Kai phone layout mockups". One page, not a separate app: the same components in the same order, rearranged by a
CSS breakpoint (narrower than ~800px), so the desktop and phone views can't drift apart.
- **Order, top to bottom:** a slim header (logo, title, the Share icon, and one ☰ menu holding Review, Edit, All
  hands and Preferences; owner 2026-12-10); the board; the timeline as a scrubber; the six step buttons; the notes
  sheet (when shown: the notes for this step first); the rest
  (note filter, note index) below. The keyboard-shortcut line is hidden.
- **Board:** the whole 760px table scaled down to the screen width (about 0.5× on a phone), nothing re-laid out.
  Tiles come out about 15px wide, small but readable, like Tenhou's phone viewer.
  The viewer's own hand is drawn bigger (44px tiles on the board, about 1.5× the others), as in Tenhou's phone
  viewer; it still fits beside the calls.
- **Tapping the board steps:** right two-thirds forward, left third back; the steps play their sounds as they do
  with the arrow keys. Tapping the centre box toggles the score differences (phones have no hover; a mouse still hovers).
- **Timeline:** full width; press anywhere on it, event dots included, and drag to scrub (desktop too); a dot
  tapped without dragging jumps to its event. On touch screens the event dots get
  a bigger target and stack at most three rows deep, so the bar stays slim; crowded ones are reached by dragging.
- **Step buttons:** the same six, full width, sized for thumbs. Holding one repeats it, as a held key does
  (desktop too): once on press, then about nine a second after a short pause.
- **Result card** sits over the board as now, sized to the screen.
- **Editing** works (it's the same editor) but isn't tuned for phones in this pass; viewing and sharing are the aim.
- Landscape phones and tablets get the desktop layout, scaled to fit if the board is wider than the screen.

## Result screen
Accepted (owner, 2026-12-08; revised the same day from a Tenhou-style full panel back to a small card, so the board
stays in view). At a win or a draw a small card sits over the table's centre (`Result.tsx`):
- **Who won** (tsumo, or ron and from whom), the **yaku** with their han in the chosen name set, then one line:
  limit name, fu, han and points ("40 Fu · 2 Han · 2600 Points"; a tsumo "2000-4000 (8000)", a dealer tsumo
  "4000 all (12000)").
- **How the fu was counted** (collapsed): Kai's engine recounts the hand (`HandValue.fuParts`); shown only when its
  count agrees with the log.
- **Dora and ura indicators**, every one revealed, for Tenhou and Mahjong Soul logs only (told apart by the log's
  ref, `platformOf`); hand-made logs leave them out.
- **Score changes:** each player (reviewed player first) with wind, change, new score; "dealt in" (放銃) and
  tenpai/noten tags; honba and riichi sticks when any.
- **A hand ended early** (D-032), by an abortive draw or a chombo: "Hand ended: nine terminals", "Hand ended:
  chombo" (途中流局：九種九牌, 途中終了：chombo), then the table's own words when the log gives them, then the score
  changes.
- **Logs with less detail:** Tenhou and Mahjong Soul logs carry yaku, han and fu; a hand-made log may carry only who
  won and the score changes. Points always come from the score changes (honba and sticks taken off). Yaku, han and fu
  come from the log, else from Kai's own count of the hand when its points match; otherwise they are left out, and a
  limit name is still given from the points (mangan and up). Nothing is shown as 0.
- × hides the card until the next result; the wheel over it keeps stepping. Double ron: one result step and card each.

## Preferences
Accepted (owner, 2026-12-08). A ⚙ menu in the header and on the open screen; saved in this browser
(`kai:prefs`), never in reviews or links (`i18n.ts`).
- **Language:** English or 日本語, every label, button and message (a typed message table per language; a new
  language is one more table). Japanese follows Tenhou's terms (放銃, 和了, 聴牌, ノーテン, 本場, 供託). Notes stay as
  written.
- **Yaku names:** Japanese, romaji, EMA-style, thorough (WRC-style) English (Tenhou English UI's sets), or Mahjong
  Soul's English client names (from amae-koromo). Default: romaji in English, Japanese in 日本語. Seat and round
  wind yaku are named per wind. Data in `yakuNames.ts`; licences in `public/third-party-licenses.txt`.

## Sound
Accepted (owner, 2026-12-08). As in Tenhou, stepping forward one step at a time plays the table's sounds; stepping
back, jumping (turn, round, note, timeline) and opening a log stay silent (`sound.ts`).
- **Tiles:** a draw is a light, high tap; a discard a firmer, lower clack. Both are made in the browser with Web Audio
  (filtered noise for the contact, short resonances for the tile, a low thud for the table), with a little random
  variation so repeats don't sound mechanical. No sound files.
- **Voice:** riichi, chii, pon, kan, kita, ron and tsumo are called in a female Japanese voice, in place of the clack
  for that step. Clips are rendered once with VOICEVOX (九州そら, credited as "VOICEVOX:九州そら" per its terms) by
  `scripts/render-voice.sh` into `assets/voice/`. Tenhou's own sounds are not used.
- **Preference:** Sound on/off and volume in the ⚙ menu (`kai:prefs`); on by default.

## Annotations
A review is about one player, the **reviewed seat**, chosen in edit mode; in view mode it is locked (owner,
2026-12-07). Annotations attach only to that player's **decisions** (owner, 2026-12-07): their discards (a riichi is
noted on its discard), calls, kans, kita and wins, and other players' discards they could have called or ronned
(passing is a choice too; ron means the shape completes, yaku and furiten unchecked). Draws, round starts and other
players' moves take no notes. Widgets show the reviewed player's view of the decision: for a discard, the hand just
before it, so the cut options include the tile actually cut. ↑/↓ step between decisions, and the action list
jumps to them.
An annotation is attached to one step. It holds:

- **kind:** small, medium or large (a mistake's size, as in AI reviews), or **good** for a play worth praising
  (shown in green; owner, 2026-12-07). The size filter applies to mistakes; good plays have their own show/hide
  toggle.
- **text:** plain text with light formatting (paragraphs, bold, links). Tile codes such as `4p` or `[0m]` render
  as tile images.
- **preferred** (optional): the action the reviewer would have taken: a tile, "call", "skip call", "riichi" or
  "dama". It is outlined on the table the way an AI review shows its choice.
- **widgets** (optional, any number): computed live from the position at that step, from the acting player's
  view.
  - *Efficiency:* every discard with the resulting shanten, live acceptance and the accepted tiles; the actual
    and preferred cuts are marked. Cuts that leave the same shanten and accept the same tiles share one row, as in
    Tenhou's 牌理 (owner, 2026-12-14).
  - *Value* (owner, 2026-12-07): what the hand is worth at tenpai, for this player's seat (dealer or not), dama and
    with riichi. Tenpai now or one cut away: each tenpai cut with its waits, live copies, and ron/tsumo values. One
    step from tenpai: each tile that brings tenpai (live copies), the best cut after it, and the value range of that
    tenpai. Ura dora and ippatsu are left out; a wait is scored as a plain tile (a red five would add a han); furiten
    waits are flagged.

  A widget stores only its kind, so it always matches the log.

**Viewing:** a step with an annotation is marked on the timeline in its size's colour. The timeline also marks the hand's
big moments, coloured by kind (calls blue, riichi gold, wins red, draws grey): hovering one names it, clicking
jumps there (see Slim timeline). The side panel shows the
notes at the current step only; later steps stay hidden until you reach them. An index lists every annotation for
jumping, unfolded to start with; on desktops it sits above the note, scrolling past about nine rows, and on phones below it
(owner, 2026-12-23).

**Slim timeline** (Status: Accepted and built, 2026-12-14; mockup on the owner's private claude.ai canvas "Kai slim timeline
mockups"): one row, about 34px tall, in place of dots stacked into rows. Each event is a thin bar in its colour,
notes are small squares under the bars, round labels stay at the top. Where events crowd, that stretch of the bar
widens and quiet stretches shrink, so no two bars are closer than 6px (on a narrow phone, as close as fits); clicks
and drags map back through the same stretch (`src/timeline.ts`). A tap within a few px of a bar jumps to its event; a
round label that would run into the next is left out. The height saved goes to the board.

**Editing:** Review opens a draft of the review (and the notes drawer). At any of the reviewed player's moves, "Add note" opens the editor
in the side panel (size, text, preferred, insert widget). Notes can be edited, moved to another step or deleted.
**Save** makes the draft the review and leaves edit mode, locking what was entered; **Cancel** throws the draft away
(owner, 2026-12-07). Share works on the saved review, so it's hidden while editing. The
draft autosaves in the browser (localStorage), so a reload mid-edit loses nothing.

**Your reviews** (owner, 2026-12-07): every review lives in the browser (localStorage) under its own key, listed on
the home screen with its title, note count and date, to reopen or delete. Opening another game or a share link adds
an entry instead of overwriting. A visit to the bare address starts at the home screen, the list there to pick
from (owner, 2026-12-09), with the review open last marked; only a URL holding a step (a reload, a link to a
place) reopens that review directly. Entries with no notes and no
draft (games only looked at) are dropped when something else is opened, so the list holds real work. Reopening the
identical review reuses its entry. The old single autosave slot moves into the list. Storage is per browser: to keep
a review safe or move it, share a link to it.

## Files and sharing
- **Open** (the home screen's import box): drop or choose a file, or paste text. Accepted: a Tenhou game link (`tenhou.net/0/?log=…&tw=…&ts=…`) or
  bare game id, fetched from `https://tenhou.net/0/log/?<id>` (mjlog XML; Tenhou sends
  `Access-Control-Allow-Origin: *`) as the whole game, opening on seat `tw` and hand `ts`; tenhou.net/6 JSON (what Tenhou's viewer exports; also
  Mahjong Soul logs converted with `scripts/majsoul-to-tenhou6.mjs`), a Mahjong Soul replay link or id (majsoul-fetch.md, D-035, D-037), Tenhou mjlog XML, a kai-log (Kai's own format, native-log.md, D-030), or a Kai review. A tenhou.net/6 log may carry Kai's `kai` key (open riichi, below).
  Several one-hand tenhou.net/6 logs pasted one per line (viewer links such as `tenhou.net/5/#json=…`, or bare JSON)
  open as one game: their rounds joined in round order, a hand given twice kept once; lines from another game (other
  players or rules) are refused, naming the line (owner, 2026-12-13).
- **Review file** (`*.kai.json`):
  ```json
  { "format": "kai-review", "version": 1, "title": "…", "reviewer": "…", "created": "2026-12-07",
    "pov": 2, "handsOpen": true, "log": { …tenhou.net/6 JSON… },
    "annotations": [ { "id": "a1", "step": "E2-0.37b", "kind": "large", "text": "…",
                       "preferred": { "tile": "9p" }, "widgets": [ { "kind": "efficiency" } ] } ] }
  ```
- **Download** is hidden for now (owner, 2026-12-10): rich reviews fit in a link. Review files still open. **Share**
  puts the same JSON, compressed with the browser's built-in
  `CompressionStream` (deflate) and base64url-encoded, in the URL hash (`…/#review=…`). A hanchan with notes comes to
  a few KB, well within URL limits. The hash never reaches the server, so nothing is stored anywhere.
- **Links that open a log** (owner, 2026-12-08): Kai's URL hash takes a log the way Tenhou's viewer does,
  `…/kai/#json=<tenhou.net/6 JSON, percent-encoded>&tw=<seat>&ts=<hand>`, or a Tenhou game,
  `…/kai/#log=<game id>&tw=…&ts=…` (fetched as above). The log opens as a new review in "Your reviews"; the URL then
  changes to the usual `#s=<step>`.
- A tenhou.net/6 export that holds one hand but names its Tenhou game (`ref`) is swapped for the whole game, on the
  same seat and hand, when Tenhou can be reached; otherwise the one hand opens and the user is told why.
- Logo: the kanji 解 ("explain, solve") in a red square, left of "Kai"; also the favicon.

## Open riichi (log extension)
Status: Accepted and built (2026-12-09, D-025). Owner asked for open riichi (オープン立直, 2 han) in hand-made tenhou.net/5–6 logs
(paifuvision; Riichi City has the yaku too): Tenhou's viewers should still play the log as a plain riichi, Kai
should show it as open. No rule variants (no double open riichi, no yakuman for dealing in).

- **The riichi stays a plain riichi.** The declaring discard is `"r<tile>"` as today, so Tenhou's viewers show
  the stick, the sideways tile and the deposit unchanged.
- **The open part is a top-level key** that Tenhou's viewers ignore (checked on tenhou.net/6, 2026-12-09: same
  playback, no page errors). Inside `log` every kyoku is positional, so nothing is added there.
  ```json
  "kai": { "v": 1, "openRiichi": [ { "round": 0, "seat": 1, "tiles": [33, 34, 35, 36, 37] } ] }
  ```
  `round` indexes `log` (0-based); `seat` is the declarer (one riichi per seat per round, so no discard index is
  needed); `tiles` are the tiles shown, Tenhou codes (`33`–`37` = 34567s; red fives `51`–`53`): the whole hand or
  only the tiles of the wait. They must all be in the 13-tile hand right after the riichi discard, and that seat
  must riichi in that round; otherwise the log is rejected with an error naming the seat, round and tile.
- **The 2 han is in the result text.** A win lists the yaku `オープン立直(2飜)` in place of `立直(1飜)`; Tenhou's
  viewer shows that text as written and takes the points from the log's own score changes. The engine gets a yaku
  `open-riichi` (2 han, closed only) matched from that text, and counts it in hand value.
- **In Kai:** the riichi event carries the open tiles. The table shows exactly those tiles face up to every seat,
  whatever the hidden-hands setting, to the right of the rest of the hand (from the holder's side); the rest stays
  hidden. They are outlined only with "All hands" on, where every tile is face up (owner, 2026-12-09). The step
  reads "Open riichi". Sample: `data/logs/open-riichi-sample.tenhou6.json`.
- `v` versions the `kai` key, which can carry other Kai-only additions later.

## Build and hosting
- **Stack:** Vite + TypeScript, a small UI library for the editor (Preact), and the engine package imported
  directly. No backend.
- **Hosting** (D-034): two sites. **kai.jong.pro** is the last release: GitHub Pages, deployed by
  `.github/workflows/pages.yml` for a `v*` tag. **kai-edge.jong.pro** is `main`: Vercel (`vercel.json`), an "edge" tag
  by the logo, not indexed by search engines. Each has its own saved reviews. Short links always open on kai.jong.pro.
  Originally GitHub Pages alone, deployed on push to main, with the kai repo made public (owner, 2026-12-07) once the first version can open a tenhou.net/6 log for a test review; private until then. History was flattened to one commit on 2026-12-07.
  Before it goes public:
  - `data/logs` hold real Mahjong Soul nicknames: replace them with seat names.
  - Screenshots and review threads need a check for names.
  - Git history still contains the originals, so publish from a fresh history (or rewrite it).
  These need the owner's go-ahead at deploy time.
- **Offline:** the built site can also be produced as a single HTML file (tiles and code inlined) that opens from
  disk.
- **Tests:** the engine keeps its tests. New tests:
  - the step builder (the riichi/call/ron order above, on the fixtures and the reviewed games);
  - the review file round-trip (save → load → same steps);
  - widget output at known positions (the existing danger and efficiency checks).

## Credits
- killer_mortal_gui (killerducky, MIT): the table layout and navigation.
- FluffyStuff tiles (CC0).
- Tenhou's viewer: the stepping model (studied, not copied).
- Tenhou English UI (MIT) and amae-koromo (MIT): yaku name sets.
- VOICEVOX:九州そら: the call voices.

## Build order (after acceptance)
1. Remove the rule-based code and docs (marked Superseded); add the step builder and its tests.
2. View mode: table, stepping, keyboard/wheel, links, round list, open file / paste.
3. Annotations in view mode, with the owner's two reviews converted to `.kai.json` as samples.
4. Edit mode, widgets, download, share link, autosave.
5. GitHub Pages deploy; single-file build.
