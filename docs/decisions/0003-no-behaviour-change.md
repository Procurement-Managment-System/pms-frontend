# 0003 — The UI refactor does not change behaviour

**Date:** 18 Nov 2026 · **Status:** Accepted

## Decision

The UI refactor changes how the app looks and how the code is organised, not what it does. These must keep working exactly as before:

- API calls and their payloads
- permissions and role access (`src/access`, `navigation.ts`)
- business rules (approval routing, totals, budget checks)
- existing URLs and query parameters

## What this means

- A refactor PR that changes behaviour is split: the behaviour change gets its own PR, description and review.
- Forms are tested to prove they send the same payload as before.
- The backend (`pms-backend/`) is not modified by the UI refactor.
