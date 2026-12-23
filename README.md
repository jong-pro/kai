# Kai

解 Kai (https://kai.jong.pro, part of jong.pro): a riichi mahjong log viewer for human reviewers. Open any Tenhou game, step through it the way Tenhou's own
viewer does, and attach feedback to any action: small, medium or large mistakes, or good plays, like an AI review
but written by a coach. Back a note up with efficiency or hand-value widgets computed from the position.
Share it as a link (optionally shortened at l.jong.pro); it all runs in the browser.

Status: first working version (view, review, share link, Tenhou fetch, saved reviews in the browser, Tenhou-style result screen, English/日本語). Design:
[docs/design/reviewer.md](docs/design/reviewer.md).

## Run it

```sh
corepack pnpm install
corepack pnpm dev      # the viewer at http://localhost:5173
corepack pnpm test     # engine and viewer tests
corepack pnpm build    # static site in packages/viewer/dist
```

Paste a Tenhou game link or id and Kai fetches the whole game from Tenhou; or open a tenhou.net/6 JSON log (Tenhou's viewer exports it; `corepack pnpm majsoul:convert` turns a Mahjong Soul
record into one), a Tenhou mjlog, or a `.kai.json` review. Keys: ←/→ step, ↑/↓ the viewed player's turns,
PgUp/PgDn round, N/P notes; the mouse wheel over the table steps too, and a click on it steps forward.

## Layout
- `packages/engine` — log ingest, replay, the step builder, and the efficiency, hand-value and danger
  calculators (danger is not shown in the app). Pure TypeScript, no I/O.
- `packages/viewer` — the web app (Vite + Preact).
