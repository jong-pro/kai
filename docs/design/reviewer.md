# Kai reviewer: a log viewer with human annotations

Status: Accepted (2026-12-07) — supersedes the rule-based review (architecture.md pipeline, principle packs,
principles.md as detectors, eval-set scoring) once accepted.

## Goal
A static web app, published on GitHub Pages, that opens any tenhou.net/6 log and lets a human reviewer annotate it
the way an AI review is annotated. It works offline, with no accounts, no database and no server.

- **View mode:** steps through the game the way Tenhou's own viewer does. Annotations are ranked small, medium or
  large; the viewer can jump between them, or only those above a chosen size, just as with an AI review.
- **Edit mode:** the reviewer attaches feedback to any step. Into each note they can insert calculator widgets:
  efficiency, danger, six-block. Those are computed from the position, never typed by hand.
- **Sharing:** the review is one JSON file (the log plus the annotations). The reviewer downloads it and sends it;
  the reader opens it in their own browser. A share link that carries the whole review inside the URL also works
  without any server (see "Sharing").

Kai no longer judges play itself. The calculators stay because they back up a human's argument: "4p was 7%
against the new riichi; 9p was genbutsu" is a widget, not a rule.

## What stays, what goes
| Keep (packages/engine) | Remove |
|---|---|
| `tiles`, `log`, ingest (tenhou.net/6 JSON, Tenhou mjlog XML), `replay` | `analyze/` (evidence, packs, decisions, cases), `packs/`, CEL and YAML dependencies |
| `shanten`/`efficiency`/`ukeire`, `danger` (facts, RiichiBook ranks, RMS %) | `principles.md`, `principle-packs.md`, `eval-set.md` results → marked Superseded (kept in history) |
| `blocks` (six-block widget), `value`/`yaku`/`context` (result screens, tenpai values in widgets) | Report mockup (`docs/design/mockups/`) |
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
- ← / → or the mouse wheel over the table: previous / next step.
- ↑ / ↓: previous / next turn of the viewed seat (skips other players' steps).
- PgUp / PgDn: previous / next round. A round list jumps anywhere.
- N / P: next / previous annotation at or above the size filter (small+, medium+, large only).

## The table
The layout follows killer_mortal_gui: four hands around a centre square with ponds, round, wall count, sticks and
honba, dora indicators, seat winds and scores. Riichi and called tiles are sideways. The viewed seat sits at the
bottom.

**Hands:** by default only the viewed seat's hand is open, so the reader sees what the player saw (owner,
2026-12-07). A toggle opens all hands, as in Tenhou's viewer; a review can save either default.

**Tiles** (owner, 2026-12-08): light 3D on the table and result panel, in CSS only, as if seen from the bottom of
the screen. Each tile's box holds its face and its thickness on the side nearest the viewer: the ivory body, then a
thin strip of the red back (hidden tiles: glossy red back, then ivory). The edge sits inside the box, so pond rows
never overlap, and a sideways tile shows the same thickness along its long side. Faint gloss, small shadow. Small
tiles in widgets and menus stay flat.

## Result screen
Accepted (owner, 2026-12-08). At a win or a draw a panel covers the table, as in Tenhou (`Result.tsx`):
- **Headline:** "30 fu 1 han 300-500 points" from the log; a limit hand shows its name instead of fu and han
  ("Haneman 18000", fu and han on the line below), a dealer tsumo "2000 all". No commas, as Tenhou.
- **Yaku** with their han, in the chosen name set; dora, red fives and ura as their own lines.
- **Winning hand** (winning tile set apart, called sets), dora and ura indicators.
- **How the fu was counted:** Kai's engine recounts the hand (`HandValue.fuParts`); shown only when its fu equals the
  log's.
- **Score boxes placed like the seats** (reviewed player at the bottom): wind, name, score with Tenhou's small "00",
  the change in blue or red; "dealt in" (放銃) under the player who dealt in; tenpai/noten at an exhaustive draw.
  Honba and riichi sticks in the middle.
- The wheel over the panel keeps stepping, to the next hand or back. **OK** hides it until the next result.
- Double ron: each win has its own result step and panel.

## Preferences
Accepted (owner, 2026-12-08). A ⚙ menu in the header and on the open screen; saved in this browser
(`kai:prefs`), never in reviews or links (`i18n.ts`).
- **Language:** English or 日本語, every label, button and message (a typed message table per language; a new
  language is one more table). Japanese follows Tenhou's terms (放銃, 和了, 聴牌, ノーテン, 本場, 供託). Notes stay as
  written. Not yet translated: the danger widget's per-side hover notes and six-block names, which come from the
  engine in English.
- **Yaku names:** Japanese, romaji, EMA-style, thorough (WRC-style) English (Tenhou English UI's sets), or Mahjong
  Soul's English client names (from amae-koromo). Default: romaji in English, Japanese in 日本語. Seat and round
  wind yaku are named per wind. Data in `yakuNames.ts`; licences in `public/third-party-licenses.txt`.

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
    and preferred cuts are marked.
  - *Danger:* every tile in hand against each opponent, or the chosen ones (genbutsu, suji, kabe/one-chance,
    honours by copies seen, dora proximity), with RiichiBook ranks and RMS percentages.
  - *Six blocks:* the hand split into blocks, with the weakest one marked.
  - *Value* (owner, 2026-12-07): what the hand is worth at tenpai, for this player's seat (dealer or not), dama and
    with riichi. Tenpai now or one cut away: each tenpai cut with its waits, live copies, and ron/tsumo values. One
    step from tenpai: each tile that brings tenpai (live copies), the best cut after it, and the value range of that
    tenpai. Ura dora and ippatsu are left out; a wait is scored as a plain tile (a red five would add a han); furiten
    waits are flagged.

  A widget stores only its kind and options (for example which opponents), so it always matches the log.

**Viewing:** a step with an annotation is marked on the timeline in its size's colour. The side panel shows the
notes at the current step only; later steps stay hidden until you reach them. An index lists every annotation for
jumping.

**Editing:** Edit opens a draft of the review. At any of the reviewed player's moves, "Add note" opens the editor
in the side panel (size, text, preferred, insert widget). Notes can be edited, moved to another step or deleted.
**Save** makes the draft the review and leaves edit mode, locking what was entered; **Cancel** throws the draft away
(owner, 2026-12-07). Open, Download and Share link work on the saved review, so they're hidden while editing. The
draft autosaves in the browser (localStorage), so a reload mid-edit loses nothing.

**Your reviews** (owner, 2026-12-07): every review lives in the browser (localStorage) under its own key, listed on
the open screen with its title, note count and date, to reopen or delete. Opening another game or a share link adds
an entry instead of overwriting; the review open last comes back on the next visit. Entries with no notes and no
draft (games only looked at) are dropped when something else is opened, so the list holds real work. Reopening the
identical review reuses its entry. The old single autosave slot moves into the list. Storage is per browser: to keep
a review safe or move it, Download it.

## Files and sharing
- **Open:** drop or choose a file, or paste text. Accepted: a Tenhou game link (`tenhou.net/0/?log=…&tw=…&ts=…`) or
  bare game id, fetched from `https://tenhou.net/0/log/?<id>` (mjlog XML; Tenhou sends
  `Access-Control-Allow-Origin: *`) as the whole game, opening on seat `tw` and hand `ts`; tenhou.net/6 JSON (what Tenhou's viewer exports; also
  Mahjong Soul logs converted with `scripts/majsoul-to-tenhou6.mjs`), Tenhou mjlog XML, or a Kai review.
- **Review file** (`*.kai.json`):
  ```json
  { "format": "kai-review", "version": 1, "title": "…", "reviewer": "…", "created": "2026-12-07",
    "pov": 2, "handsOpen": true, "log": { …tenhou.net/6 JSON… },
    "annotations": [ { "id": "a1", "step": "E2-0.37b", "kind": "large", "text": "…",
                       "preferred": { "tile": "9p" }, "widgets": [ { "kind": "danger", "against": [1, 3] } ] } ] }
  ```
- **Download** saves that file. **Share link** puts the same JSON, compressed with the browser's built-in
  `CompressionStream` (deflate) and base64url-encoded, in the URL hash (`…/#review=…`). A hanchan with notes comes to
  a few KB, well within URL limits. The hash never reaches the server, so nothing is stored anywhere.
- **Links that open a log** (owner, 2026-12-08): Kai's URL hash takes a log the way Tenhou's viewer does,
  `…/kai/#json=<tenhou.net/6 JSON, percent-encoded>&tw=<seat>&ts=<hand>`, or a Tenhou game,
  `…/kai/#log=<game id>&tw=…&ts=…` (fetched as above). The log opens as a new review in "Your reviews"; the URL then
  changes to the usual `#s=<step>`.
- A tenhou.net/6 export that holds one hand but names its Tenhou game (`ref`) is swapped for the whole game, on the
  same seat and hand, when Tenhou can be reached; otherwise the one hand opens and the user is told why.
- Logo: the kanji 解 ("explain, solve") in a red square, left of "Kai"; also the favicon.

## Build and hosting
- **Stack:** Vite + TypeScript, a small UI library for the editor (Preact), and the engine package imported
  directly. No backend.
- **Hosting:** GitHub Pages via a GitHub Actions workflow (`.github/workflows/pages.yml`: test, build, deploy on push
  to main; skipped while the repo is private), with the kai repo made public (owner, 2026-12-07) once the first version can open a tenhou.net/6 log for a test review; private until then. History was flattened to one commit on 2026-12-07.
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

## Build order (after acceptance)
1. Remove the rule-based code and docs (marked Superseded); add the step builder and its tests.
2. View mode: table, stepping, keyboard/wheel, links, round list, open file / paste.
3. Annotations in view mode, with the owner's two reviews converted to `.kai.json` as samples.
4. Edit mode, widgets, download, share link, autosave.
5. GitHub Pages deploy; single-file build.
