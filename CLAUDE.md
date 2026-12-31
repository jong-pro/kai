# Kai — agent instructions

Kai is a static web app for reviewing riichi mahjong logs by hand: a Tenhou-viewer-style stepper with editable,
ranked annotations and calculator widgets (efficiency, hand value). Reviews are JSON files or share links;
no server (D-019). 4-player and sanma.

## Where things live
- `docs/design/` — design spec. **Start at `docs/design/reviewer.md`.**
  - `00-original-spec.md` — the owner's original words, verbatim (the first, since-dropped design). Do not edit.
  - `open-questions.md` (`Q-###`) and `decisions.md` (`D-###`, append-only).
  - `danger.md` — the engine's danger facts (no widget shows them, D-033).
  - `majsoul-fetch.md` — opening Mahjong Soul links through log.jong.pro (its server side is in jong-pro/log).
  - `native-log.md` — kai-log, Kai's own log format (irregular play, rulings, unseen tiles). The reference for
    outside generators is `docs/kai-log.md`, with JSON Schemas in `docs/schema/`; keep all three in step.
- `docs/research/` — research notes, facts tagged [V] verified / [I] inferred / [S] secondary.
- `packages/engine/` — TypeScript engine: ingest (`src/ingest/`: Tenhou mjlog, tenhou.net/6, kai-log), replay to positions,
  the viewer's step builder (`src/steps.ts`), shanten/efficiency, hand value, danger facts.
- `packages/viewer/` — the web app (Vite + Preact): table, stepping, notes, editor, widgets, review file and share
  links (`src/review.ts`).
- From the root: `corepack pnpm dev` / `test` / `typecheck` / `build`.
- `data/logs/` — decoded logs in tenhou.net/6 JSON (player names replaced by seat names) and kai-log samples
  (`*.kai-log.json`); all are the viewer's samples; `data/reviews/` — the
  owner's two reviews, to become sample review files; `data/fixtures/tenhou/` — public Tenhou mjlogs (4p, sanma).
- `tools/majsoul-token/` — unpacked Chrome extension that copies a Mahjong Soul login token.
- `assets/tiles/` — tile art (FluffyStuff, CC0).
- `memory/` — durable agent memory for this project (see below).

## Working rules (from the owner)
- **Never build a design without confirmation.** Propose first (doc section, mockup, or PR), get explicit approval,
  then implement. Design docs carry a `Status:` line; only `Accepted` designs get implemented.
- Ask as many questions as needed; record unanswered ones in `open-questions.md` rather than guessing.
- Keep memory in this repo (`memory/`), not in the Claude account's private memory.
- **Credit others in `THANKS.md`** whenever we use their data, code or ideas. Respect licences; unlicensed code is
  read for understanding only.
- **Release notes** collect in `CHANGELOG.md` under "Unreleased": with each change a user would notice, add a line in
  plain words, in the same commit. Cut a release only when the owner asks: move the
  notes under the new version, bump both `package.json` versions, push, then tag `v1.2.3` and make the GitHub release.
- Raw platform captures and Discord exports never get committed (they contain other people's names and session
  data); see `.gitignore`.
- Work in the local tree; commit and push to `main` only when the owner asks (pushing main
  deploys kai-edge.jong.pro; a `v*` tag deploys kai.jong.pro, D-034).

## Core rule
Numbers shown to the reader (shanten, acceptance, danger, hand value) come from the engine, never typed by hand.
The repo is meant to become public: no real player names, no raw captures or chat exports, no book PDFs.

## Related project
anyRiichi, now 譜 Logs at log.jong.pro (`../anyriichi`, jong-pro/log); both apps are jong.pro (D-023) and share a
palette and the header app switcher (`src/apps.ts` ↔ anyRiichi `apps/web/src/lib/jong-apps.ts`). — log aggregation, Tenhou/Mahjong Soul ingestion research, the
debug extension that captures Mahjong Soul websocket traffic. Kai talks to it only as a black box (D-001).

## Memory
`memory/MEMORY.md` is the index (one line per memory file). Each memory file holds one fact with frontmatter
(`name`, `description`, `type: user|feedback|project|reference`). Read the index at session start.
