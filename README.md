# Kai

A riichi mahjong log viewer for human reviewers. Open any tenhou.net/6 log, step through it the way Tenhou's own
viewer does, and attach feedback to any action: small, medium or large mistakes, or good plays, like an AI review
but written by a coach. Back a note up with efficiency, danger or six-block widgets computed from the position.
Download the review as one JSON file, or share it as a link; it all runs in the browser, with no server.

Status: first working version (view, edit, download, share link, autosave). Design:
[docs/design/reviewer.md](docs/design/reviewer.md).

## Run it

```sh
corepack pnpm install
corepack pnpm dev      # the viewer at http://localhost:5173
corepack pnpm test     # engine and viewer tests
corepack pnpm build    # static site in packages/viewer/dist
```

Open a tenhou.net/6 JSON log (Tenhou's viewer exports it; `corepack pnpm majsoul:convert` turns a Mahjong Soul
record into one), a Tenhou mjlog, or a `.kai.json` review. Keys: ←/→ step, ↑/↓ the viewed player's turns,
PgUp/PgDn round, N/P notes; the mouse wheel over the table steps too.

## Layout
- `packages/engine` — log ingest, replay, the step builder, and the efficiency, danger, six-block and hand-value
  calculators. Pure TypeScript, no I/O.
- `packages/viewer` — the web app (Vite + Preact).
