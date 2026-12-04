# Portal foundation Implementation Plan

**Goal:** consolidate the marketplace source code and publication checks without overwriting the current minimal frontend or starting services.
**Architecture:** selective import from the approved backend commit; static site remains independently deployed. Link the original converter page to the marketplace without moving or removing its form. Validate referenced assets in the export and verify computed styles in browser QA.
**Tech Stack:** Next.js 16.3.6, Node 22, SQLite, Playwright, GitHub Actions.
**Spec:** docs/superpowers/specs/2026-12-01-mega-master-incremento-1.md.

## Constraints
- Keep lamorim das promoções lowercase, existing avatar, current UI and conversion logic. No fake data in public catalog.
- No merge of stale PR #6. Import only the isolated backend, tests, documentation and ignore patterns. No production database or secrets in Git.
- No deployment of the backend or modification of n8n, bots, VPS, affiliate rules or tokens.
- No public alerts signup or notification claims without identity, consent and delivery integration.

## Tasks
- [ ] Import the seven existing backend/test/docs blobs from d495b6b and preserve UI from 3a9c36a; verify prior 49 and six backend tests.
- [ ] Add static export regression tests and check script, verifying every market route has its own CSS and global styles, and that referenced local CSS/JS assets exist below the deployment prefix.
- [ ] Add root navigation to offers, coupons and stores; keep ToolSwitcher and its original route. Verify links in browser and check computed stylesheet application at six widths.
- [ ] Require export validation before Pages artifact upload and in CI. Configure optional public feed URL via repository variable; leave unset until source is authorized.
- [ ] Review diff and tests, keep integration branch isolated until successful validation. Future phases: authorized feed, producer mapping and security, identity/consent, notification delivery, canonical variant identity and price history, administration and SEO.

Ruling: root retains original converter and gains navigation instead of replacing the landing page; avoids breaking existing links. Backend remains dormant. No independent reviewer available; CI and self-review required before promotion.
