---
name: repo-stays-private
description: kai went public on 2026-12-08 with the GitHub Pages site at triplehelix.org/kai; outward changes need the owner
metadata:
  type: project
---

The kai repo (joshk0/kai) was private until the first working version, then the owner made it public
(2026-12-08). The site deploys from main to GitHub Pages at https://triplehelix.org/kai/ (custom domain), so every
push to main publishes. History was flattened to one commit on 2026-12-07; the owner was reminded to ask GitHub
Support to purge cached old commits.

**Why:** the owner wanted to publish a usable tool, not a work in progress.
**How to apply:** treat pushes as publishing (see [[commit-on-request]]); anything committed is public, so check
licences of third-party art and data before committing (see [[owner-working-style]]).
