---
name: repo-stays-private
description: kai went public on 2026-12-08 with the GitHub Pages site, now at kai.jong.pro (was triplehelix.org/kai); outward changes need the owner
metadata:
  type: project
---

The kai repo (now jong-pro/kai, moved from joshk0/kai on 2026-12-09) was private until the first working version, then the owner made it public
(2026-12-08). The site deploys from main to GitHub Pages at https://kai.jong.pro/ (custom domain since 2026-12-09, D-023), so every
push to main publishes. History was flattened to one commit on 2026-12-07; the owner was reminded to ask GitHub
Support to purge cached old commits.

**Why:** the owner wanted to publish a usable tool, not a work in progress.
**How to apply:** treat pushes as publishing (see [[commit-on-request]]); anything committed is public, so check
licences of third-party art and data before committing (see [[owner-working-style]]).
