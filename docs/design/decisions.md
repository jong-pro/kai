# Decision log

Append-only. Each entry: id, date, decision, why, source.

## D-001 Standalone repo (2026-12-04)
Kai is its own repo, not part of anyRiichi. The two may later talk to each other as black boxes (e.g. a
"review this game" link from anyRiichi). Source: owner, kickoff answers.

## D-002 Hosted from the start (2026-12-04) — superseded by D-010
Kai is designed as a hosted web app from v1; local runs are for iteration. Source: owner.

## D-003 Sanma in v1 (2026-12-04)
3-player support ships with the first version, alongside 4-player. Source: owner.

## D-004 v1 input is Tenhou log ids (2026-12-04)
The first version reviews Tenhou logs by id/URL only. Mahjong Soul comes later; for now Mahjong Soul captures are
used only to build training/eval data from the owner's past reviews. Source: owner.

## D-005 Detectors, not an AI engine, decide what gets flagged (2026-12-04)
Kai flags decisions with deterministic detectors that encode coaching principles; the LLM explains and converses
but never computes tile math. No Mortal/akochan baseline in v1 (weights unavailable / license limits / no sanma —
see `docs/research/review-engines.md`). Source: proposal accepted in conversation; architecture details still
`Proposed`.

## D-006 Kai teaches concepts to beginner–intermediate players (2026-12-04)
Kai will be weaker than a quantitative ML model, and that's accepted. Its audience is beginner-to-intermediate
human learners, and its purpose is to reinforce the concepts in the resources they read (RiichiBooks, natsuai's
Mahjong Digital, the owner's book library). Findings cite those resources and are ranked by teaching value.
Source: owner.

## D-007 Private repo; owner's reviews and screenshots are committed, books never (2026-12-04)
The repo stays private for now. Cleaned review threads (student anonymized, Discord links removed), the matched
screenshots and the decoded logs are committed under `data/` as training/eval data. Book PDFs are never committed.
Resolves Q-006. Source: owner.

## D-008 Mahjong Soul decoding uses majsoul-naga as a black-box dependency (2026-12-04)
`majsoul-naga` (AsaChiri, MIT) is a devDependency pinned to a commit; `scripts/majsoul-to-tenhou6.mjs` runs its
userscript inside a `node:vm` context with no network, filesystem or GM_* APIs and calls only its exported
converter. 4-player only; Kai's own converter (with sanma) comes when Mahjong Soul becomes a user feature.
Resolves Q-007. Source: owner.

## D-009 Book rules by default; conflicting viewpoints are shown, attributed (2026-12-04)
When the books and the owner (or two books) disagree, Kai keeps the book rule as its default verdict, and
presents the other viewpoints alongside with their source ("RiichiBook: …; RMS: …; the reviewer's view: …").
Kai doesn't have to pick a single answer. Source: owner ("ideally, Kai could offer a variety of even conflicting
viewpoints").

## D-010 Local-first: CLI report + local MCP server; supersedes D-002 (2026-12-04)
Kai runs locally and outputs a self-contained HTML report like mjai-reviewer's
(gh.ekyu.moe/mjai-reviewer-demo.html). Where an LLM is needed (summaries, conversation), Kai is a locally running
MCP server used from the runner's own LLM client, so the LLM cost is borne by the runner. No hosting, accounts or
spend caps. Stack: TypeScript/Node. Resolves Q-001 and Q-002. Source: owner.

## D-011 Private GitHub repo joshk0/kai (2026-12-04)
Source: owner.

## D-012 MCP exposes detectors and calculators as individual tools (2026-12-04)
Each detector is its own MCP tool, alongside calculators (shanten, efficiency/ukeire with upgrades as in
Riichi-Trainer, hand value, danger, placement, blocks). All tools accept a log position or a free position. Kai
writes its own efficiency code; Riichi-Trainer is GPL-3.0 and is credited for the idea only. Source: owner.

## D-013 One `analyze` tool; Kai analyzes the action taken, not what to do (2026-12-04)
The MCP exposes a single judgment tool, `analyze(position, action)`, which runs every detector and returns all
principles the player's action touches, with stance `against` / `with` / `tension`, evidence, viewpoints and
references. Detectors are internal (no per-detector tools); calculators stay separate tools. Kai's subject is the
decision already made: alternatives appear only as comparisons that explain what the action gained or gave up,
never as a recommended move. Supersedes the per-detector part of D-012. Source: owner.

## D-014 The owner's principle pack is called "Josh" (2026-12-04)
Pack id `josh`, built from the owner's reviews. Opt-in like any other coach's pack; the book packs are the default
(the owner named the pack; the opt-in default follows the proposal and can be revisited). Source: owner.

## D-015 Pack conditions are written in CEL (2026-12-04)
Use an existing expression language that's easy for an agent to write while turning a book or a player's reviews
into a pack: CEL (Common Expression Language) — readable, side-effect-free, type-checked against the detectors'
evidence schema. Source: owner (chose "an existing one"; CEL picked over JSONLogic for readability).

## D-016 MCP transport: stdio first, small hosted endpoint planned (2026-12-04)
v1 supports stdio clients only (Claude Desktop, Claude Code). A small, stateless, account-free hosted endpoint
over Streamable HTTP is planned so ChatGPT and the Gemini app can use Kai; v1 is built to make that easy
(stateless tools, I/O-free engine, transport separated from tools). Resolves Q-013. Source: owner.

## D-017 Design docs accepted; build starts with the engine core (2026-12-04)
architecture.md, danger.md, principle-packs.md, eval-set.md and principles.md are Accepted. First build: the engine
core (Tenhou ingest for 4p and sanma, replay, shanten/ukeire, danger facts), tested against the eval cases.
Source: owner.

## D-018 P-006a: more than one riichi (2026-12-04)
New sub-principle under P-006, worded "more than one riichi" (owner's wording). When no tile is safe against every
riichi, explanations say so first and weigh whose riichi to respect; single-riichi "safest tile" rules stay quiet
there. Riichi Book's riichi-tile-suji note is shown only when the cut actually is suji through a riichi
declaration tile. Source: owner, on the report mockup (R2 E2-0 t12/t14).

## D-019 Pivot: human-annotated log reviewer; rule-based review dropped (2026-12-07)
Kai becomes a static web viewer and editor for tenhou.net/6 logs: Tenhou-viewer-style stepping, human annotations
(small/medium/large/good) with efficiency, danger and six-block widgets, review files downloadable as JSON and
shareable by link, hosted on GitHub Pages with no backend. The rule-based review (principle packs, detectors, eval
scoring) and the MCP server are dropped; the engine's calculators stay. The design is in `reviewer.md`, status
Proposed. Default view shows only the viewed seat's hand; the repo is to be made public for Pages after the data is
scrubbed. Source: owner.

## D-020 reviewer.md accepted (2026-12-07)
The owner accepted `reviewer.md`; building follows its build order. The repo stays private until the first version
can open a tenhou.net/6 log for a test review. History was flattened to one commit before that. Source: owner.

## D-021 One reviewed seat; notes only on its moves (2026-12-07)
The viewed seat is the reviewed player. View mode locks it; edit mode chooses it. Notes can only sit on the reviewed
player's own moves, never on other players' moves. A pasted log opens on the seat named 私 when it has one.
Source: owner.

## D-022 Notes go on decisions, not on every move (2026-12-07)
Refines D-021: the reviewed player's draws aren't choices and take no notes; their discards, calls, kans, kita and
wins do, and so do other players' discards they could have called or ronned. A discard's widgets show the position
just before it. Source: owner (a riichi note landed on the draw instead of the 9p discard).

## D-023 jong.pro: Kai moves to kai.jong.pro and shares one look with Logs (2026-12-09)
The owner bought jong.pro to unify Kai and anyRiichi (now 譜 Logs at log.jong.pro). Kai is served at
**kai.jong.pro** (GitHub Pages custom domain; triplehelix.org/kai redirects). Both apps share Logs' palette (light
neutral ground, Inter, teal accent); only the top strip and the square kanji tell them apart: Kai keeps its felt-green
strip and vermilion 解, Logs has a navy strip and teal 譜. A ▾ left of the logo opens an app switcher listing every
jong.pro app (kanji, name, one line; `src/apps.ts`, mirrored in anyRiichi's `lib/jong-apps.ts`). The table's felt and
tile art are unchanged. Opt-in short links at l.jong.pro are planned separately (they store the review on a
server, so Share keeps the long link by default). Source: owner, 2026-12-09.

## D-024 Opt-in short links (2026-12-09)
Share keeps the long link (the whole review in the URL's `#`, nothing uploaded). A separate **Short link** item asks
first, then stores the review hash (`s=<step>&r=<review>`) at log.jong.pro and copies `https://l.jong.pro/<code>`,
which opens `kai.jong.pro/#l=<code>`; Kai fetches the hash back and keeps `l=<code>` in the address bar. Server side,
limits and privacy: anyRiichi D-074 and its privacy policy section 6. Source: owner, 2026-12-09.

## D-025 Open riichi as a log extension (2026-12-09)
Hand-made tenhou.net/5–6 logs (paifuvision; Riichi City has the yaku) can mark a riichi as open (オープン立直,
2 han, no rule variants). The declaring discard stays `"r<tile>"`, so Tenhou's viewers play a plain riichi; a
top-level `kai: {v: 1, openRiichi: [{round, seat, tiles}]}` (ignored by tenhou.net/6, checked) lists the shown tiles,
which must be in the hand after the declaration; a win lists `オープン立直(2飜)`. Kai shows the tiles face up and
outlined to every seat, calls the step "Open riichi", and scores the yaku at 2 han in place of riichi; the danger
widget is unchanged. Spec: reviewer.md "Open riichi (log extension)". Source: owner,
2026-12-09.

## D-026 Viewing vs reviewing, one Share button, a home page (2026-12-10)
A log with no notes shows no notes UI: the board fills the window like Tenhou's viewer. Notes, the filter, the index
and the editor live in a drawer (desktop) or sheet (phone) that shows for a review with notes or once Review is
pressed, and can be hidden. Review and Edit split: Review edits notes, Edit holds game details (title, reviewer,
player names and picture URLs, later felt / tile backs / tile faces). Share and Short link become one Share popup
(long link first, then "Shorten URL"), outside the phone menu. Download is hidden; the open screen becomes Kai's
home page. Spec: reviewer.md "Viewing and reviewing". Source: owner, 2026-12-10.

## D-027 Camera: watch from any seat (2026-12-14)
Clicking a player's name on the board turns the table to their seat, in viewing and reviewing alike. The camera is
view state, separate from the reviewed seat: D-021 stands, so notes and widgets stay on the reviewed player's
decisions, and arriving at a noted step turns the camera back to them. In a review a bar offers the way back; links
keep the camera as `tw`. Without a review, ↑/↓, the action list and shanten badges follow the camera. Spec:
reviewer.md "Camera". Source: owner, 2026-12-13/14.

## D-028 Six-block widget dropped (2026-12-14)
How a hand splits into blocks is interpretation, and the automatic split could show more than six blocks under a
"six blocks" label. Block talk goes in the note text; older reviews carrying the widget just lose it. Source: owner.

## D-029 Danger widget: one opponent per page (2026-12-14)
Three opponents side by side never fit the drawer. The widget shows one opponent at a time, paged with ‹ › arrows
by the name (arrows, not tabs: owner). It opens on the riichi player, else the first opponent. The page is view
state; the widget still stores only `against`, so reviews and links are unchanged. Spec: reviewer.md "Annotations".
Source: owner, 2026-12-14.

## D-030 Kai's own log format, kai-log (2026-12-16/17)
tenhou.net/6 can't record irregular play: it never says whose turn it is, so a missed or doubled draw shifts every
later entry. Kai gets its own log format, `kai-log`: the engine's GameLog written to a file. Common moves are short
tokens (`0+5m`, `1-4m*`, `2p55s`); everything else is an object (owner). Tiles are mpsz (owner). Kai records the
table's rulings (`deadHand`, `penalty`) and doesn't apply any rule set's shouhai or taahai policy (owner); it marks a
wrong hand count on the badge and turns the hand calculators off for that hand. `?` is a tile nobody saw, so a
camera's partial view, or one scenario, is an ordinary kai-log (owner); a discard not known to be tsumogiri gets a
circled ? on the corner of the pond tile (owner). No wall order for now (owner: too many problems). A scenario
builder is parked (owner). Spec: native-log.md; reference for generators: docs/kai-log.md, with a JSON Schema.
Source: owner, 2026-12-16/17.

## D-031 Honba value in kai-log (2026-12-18)
Tables pay honba differently: 300 a ron and 100 all, or 1500 a ron and 500 all. `deltas` always held the real
payout, but nothing said what a counter was worth, and the result card assumed 100 a payer when it took the honba
back out to show the hand's value. kai-log gets `rules.honba = { ron, tsumo }` (`ron` from the discarder, `tsumo`
from each payer; two numbers so Kai never guesses a table's split), default 100 a payer. The result card uses it, and
the file's `points` first when given. A round's only win that gives `points` must add up: winner's delta =
`points` + honba + riichi sticks. The check found the open riichi sample's payout wrong (7000/4000/4000 for a
3000-6000 haneman at 2 honba, 4 sticks); it is now 6200/3200/3200, winner +16600. Spec: native-log.md.
Source: owner, 2026-12-18.

## D-032 A hand ended by a chombo (2026-12-19)
A chombo that stops the hand is the existing `penalty` with `ends: true`, not a new event or a `ryuukyoku` reason
(owner). It gains an optional `text`: what happened in the table's words ("Mia H. calls a false ron"), shown as
written. The card for any hand that ends early reads "Hand ended" (owner): "Hand ended: chombo" for a penalty, "Hand
ended: nine terminals" and so on for the aborts, and "Hand ended" with the text under it for a draw reason Kai doesn't
know. Japanese: 途中終了 for the generic heading, 途中流局：九種九牌 for the aborts. Riichi sticks returned at a
chombo go in `deltas`, so scores stay consistent across rounds (owner). A tenhou.net/6 log needs no extension: the
free-text result reason is enough (owner). A replayed hand repeats its round and honba; the second play's step ids get
`~2`. Spec: native-log.md; reference: docs/kai-log.md "Chombo". Source: owner, 2026-12-19.

## D-033 Danger widget dropped (2026-12-23)
Too half-baked to ship in 1.0.0 (owner). It is gone from the editor, notes, the review schema and docs/kai-log.md;
older reviews and links carrying it still open and just lose the widget. The engine's danger facts (danger.md) and
their tests stay, unused by the app. Supersedes D-029. Source: owner, 2026-12-23.

## D-034 An edge site beside the release site (2026-12-23)
Pushing main no longer changes kai.jong.pro; only a release tag (`v*`) does. Main goes to kai-edge.jong.pro on Vercel
(owner's choice of host and name). A separate address, not a path on kai.jong.pro, so the two don't share saved
reviews. An urgent fix is a small release, branched from the last tag if main isn't ready. Spec: reviewer.md "Build and
hosting". Source: owner, 2026-12-23.

## D-035 Mahjong Soul games open by link, for the owner first (2026-12-30)
Kai will accept Mahjong Soul replay links. log.jong.pro fetches the record with a spare account's token, beside the
short links (owner's choice of place), at most one game every 60 seconds (owner). Only the owner can fetch at first,
by a cookie holding a secret key, added by hand (owner). Expired tokens are replaced by pasting a new one. Extends
D-004; the Logs side is its D-084. Spec: majsoul-fetch.md. Source: owner, 2026-12-30.

## D-036 The Mahjong Soul token is a Vercel environment variable (2026-12-30)
Replaces D-035's pasting a new token into Kai: the owner finds a deployment simpler than a token box, its endpoint and a
token in the database. The token is `MAJSOUL_TOKEN` in the Logs project; Kai only says when it needs replacing. The key
cookie stays. Spec: majsoul-fetch.md. Source: owner, 2026-12-30.

## D-037 Mahjong Soul links are open to everyone (2026-12-31)
Ends D-035's owner-only trial: the key cookie is gone and any Kai visitor can fetch, still one game every 60 seconds for
everyone together. The database still checks the key, now sent by log.jong.pro from `MAJSOUL_KEY` on Vercel, because its
functions can be called with a public key. A Vercel monitor emails the owner when the route gets more than 20 requests in
an hour (owner's limit). The Logs side is its D-087. Spec: majsoul-fetch.md. Source: owner, 2026-12-31.

## D-038 Copy a game as a tenhou.net/6 log (2026-12-31)
The Share popup gets a button that copies the game in tenhou.net/6 format, only when the format can hold it. Open riichi
may be flattened to riichi; shouhai, taahai, unknown tiles, and riichi or a win on seven pairs with four of a kind block
it, with the reason on hover (owner). Kai also blocks what the format has no place for: dead hands and mid-hand
penalties, missing scores or results, and play that doesn't read back the same. Spec: reviewer.md "Viewing and
reviewing". Source: owner, 2026-12-31.

## D-039 Flowers as nukidora (2026-12-31)
A kai-log can say `rules.nukidora: "flower"`: sanma players set aside flowers, not Norths. They are
`1f`–`4f`, spring to winter, and a player's flowers show as one tile with ×1 to ×4, since which flower it was doesn't
matter (owner). They are added to the wall (59 draws in sanma); North becomes an ordinary tile, a yakuhai only where
D-041 makes it one; setting one aside breaks ippatsu; a flower indicator makes each flower one more dora (Kai's proposal, unchanged by the owner). Tenhou has no flowers, so such a game
can't be copied as tenhou.net/6. Reference: docs/kai-log.md "Flowers". Source: owner, 2026-12-31.

## D-040 The shiro pocchi (2026-12-31)
A special White, in place of a regular one, that is a wild card while drawn in riichi (owner). A kai-log writes it `0z`,
the owner's second suggestion, like the red fives' `0m`. Kai scores a tsumo on it as the winning tile worth most, and as
a White everywhere else. The calculators don't count it among a riichi hand's waits. As tenhou.net/6 it becomes a plain
White; a wild-card win blocks the copy. Reference: docs/kai-log.md. Source: owner, 2026-12-31.

## D-041 Yakuhai for everyone (2026-12-31)
`rules.yakuhai` in a kai-log lists, per round wind, the tiles that are yakuhai for every player, such as
`{ "E": ["1z", "3z"], "S": ["2z", "4z"] }` for tonshaba and nanpeiba, or North in both rounds; any number tile works too
(owner's structure). As in the owner's examples, a list includes the round's own wind and so replaces it. Kai's reading of
the rest: a round left out keeps its wind, seat winds add their own han, and dragons always count and can't be listed. The
yaku id is `round-wind` for the round's wind, else `yakuhai:3z`. Reference: docs/kai-log.md. Source: owner, 2026-12-31.
