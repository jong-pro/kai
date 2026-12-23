---
name: repo-stays-private
description: kai went public on 2026-12-08 with the GitHub Pages site, now at kai.jong.pro (was triplehelix.org/kai); outward changes need the owner
metadata:
  type: project
---

The kai repo (now jong-pro/kai, moved from joshk0/kai on 2026-12-09) was private until the first working version, then the owner made it public
(2026-12-08). Since 2026-12-23 (D-034) a `v*` tag deploys https://kai.jong.pro/ (GitHub Pages) and main deploys
https://kai-edge.jong.pro/ (Vercel), so every push to main still publishes, to the edge site. History was flattened to one commit on 2026-12-07; the owner was reminded to ask GitHub
Support to purge cached old commits.

**Why:** the owner wanted to publish a usable tool, not a work in progress.
**How to apply:** treat pushes as publishing (see [[commit-on-request]]); anything committed is public, so check
licences of third-party art and data before committing (see [[owner-working-style]]).
