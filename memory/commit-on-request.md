---
name: commit-on-request
description: work locally during dev iterations; commit and push to main only when the owner asks
metadata:
  type: feedback
---

During development iterations, keep changes in the local tree and commit or push only when the owner asks
(owner, 2026-12-08). This replaces the earlier "commit to main and push" habit.

**Why:** every push to main is a commit in public history and an edge-site deploy; small tweak-by-tweak commits clog main.
**How to apply:** finish a change, test it locally (tests, build, screenshots), report, and leave it uncommitted.
When the owner asks to commit or push, batch the work into one meaningful commit. Pushing to main deploys
kai-edge.jong.pro; release tags deploy kai.jong.pro (D-034). See [[owner-working-style]].
