# Open questions

Resolve here when they become relevant and record the outcome in `decisions.md`.

- ~~**Q-001 Stack.**~~ Resolved: D-010 (local TypeScript CLI + MCP server). Proposed: TypeScript pnpm monorepo, Next.js on Vercel, Supabase (auth + Postgres), Claude API —
  same as anyRiichi. Alternatives: a single Next.js app with no DB until chat history is needed.
- ~~**Q-002 Cost limits.**~~ Moot: D-010 (runner pays for their own LLM). Who can use the hosted app (open sign-up, invite-only, owner's students)? Daily review
  limits per user? Monthly LLM budget cap?
- **Q-003 Narrator model.** Now the runner's choice (D-010). Still worth measuring which client/model handles the MCP tools well.
- **Q-004 AI baseline later?** Ask akochan's author for permission to show its evaluations (4-player only) as an
  optional "AI disagrees here" signal? Not needed for v1.
- **Q-005 Report mockup.** Layout of the HTML report (header, themes, rounds, decision entries, board stepper). Proposed: `mockups/report-mockup.html` (see `mockups/README.md`), awaiting the owner's decision.
- ~~**Q-006 Repo visibility and data.**~~ Resolved: D-007. Public or private repo? May decoded logs (with Mahjong Soul nicknames) and
  the owner's review text be committed, or should `data/` stay local?
- ~~**Q-007 Mahjong Soul conversion for eval data.**~~ Resolved: D-008. Reuse AsaChiri/majsoul-naga's MIT converter (vendored with
  credit) or write Kai's own Mahjong Soul → tenhou6 converter now (needed later for D-004's follow-up anyway)?
- **Q-008 Japanese.** anyRiichi is bilingual; should Kai's UI and explanations support Japanese in v1?
- **Q-009 Reviewer persona.** Explanations in the owner's voice (casual, Discord-style) or a neutral coach voice?
- **Q-010 Using the books.** Map each principle to book sections by reading them offline (agent-assisted), and
  keep book text out of the hosted app? Or does the owner want retrieval over the books for the narrator (only if
  licensing allows)?
- ~~**Q-011 Owner's pack name and default.**~~ Resolved: D-014 (`josh`, opt-in). Name of the owner's pack and whether it's on by
  default or opt-in like any other coach's.
- ~~**Q-012 Pack expression language.**~~ Resolved: D-015 (CEL). Use an existing safe expression language (e.g. CEL or JSONLogic) or a tiny
  custom one?
- ~~**Q-013 Reaching ChatGPT and the Gemini app.**~~ Resolved: D-016 (stdio first; plan a small hosted endpoint). They only connect to remote MCP servers (Streamable HTTP over
  HTTPS). Options: `kai mcp --http` with a user-run tunnel; a small hosted Kai endpoint (stateless, analyzes
  pasted logs/positions, no accounts); or support only stdio clients (Claude Desktop/Code) at first.
- ~~**Q-014 Value look-ahead.**~~ Dropped with the rule-based review (D-019). Today `value_before/after` is exact only at tenpai; otherwise it's a static estimate
  (dora + yaku paths, riichi if closed, fixed fu) with no draws simulated. Proposed: for hands at ≤2-shanten,
  enumerate draws of live tiles and the best discards to tenpai (1–2 steps), score each tenpai with the exact
  hand-value calculator, and weight by draw probability → per candidate cut: expected tenpai value, chance of
  mangan+, and the most likely yaku. Owner raised this on R2 E3-0 t5 (keeping the dora N). Awaiting the owner's go.
