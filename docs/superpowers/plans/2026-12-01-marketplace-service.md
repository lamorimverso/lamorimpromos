# Marketplace service — increment 2
**Goal:** create a persistent catalog and alert inbox without touching the existing bot, VPS, converter or production branch.
**Architecture:** isolated Node 22.13+ HTTP service, SQLite with transactions, public read-only catalog, authenticated internal ingestion and alert management. Existing Next.js export remains independent; an explicitly configured public catalog URL may replace the bundled empty feed in staging. No new hosting or credentials are assumed.
**Spec:** docs/superpowers/specs/2026-12-01-mega-master-incremento-1.md.

## Constraints
- No fabricated offers; a trusted publisher must prove identity, authorization, affiliate ownership and expiry before ingestion. The service verifies the contract, not affiliate ownership.
- No public self-service alert registration until owner authentication, consent, rate limiting and a notification channel are available.
- No outbound URL resolution or conversion in this service.
- No changes to production, main, existing converter or automation.
- No database or secrets in Git.

## Implementation and validation
- [ ] Catalog ingest: persist sanitized fields; require unique immutable event IDs; reject invalid/unsafe events; reject older updates after withdrawal; filter expiry at read time.
- [ ] Alert registry: parse existing alert rules; owner-scoped CRUD, limit counts; transactionally create a durable deduplicated inbox; pause/delete. This is an in-site inbox, not an external notification delivery claim.
- [ ] HTTP API: protect all internal routes with a server-side token; limit JSON body; public catalog only; restrict CORS to configured site origin; no secret in frontend.
- [ ] Frontend catalog: optionally load verified feed from configured URL, fail closed when unavailable, retain empty state without configuration.
- [ ] CI: run all tests/build; add browser smoke checks at specified widths; retain a reviewable artifact if feasible.

## Review focus
Replay conflicts, stale events after withdrawal, data leakage through JSON, unauthorized owner access, duplicate notifications, invalid/expired offers, offline feed.
## Rollback
Do not merge draft PR. Later deployment must be separately authorized; stopping this isolated service must not interrupt bots. Back up database before migrations; no destructive reset.
