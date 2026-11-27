# Supplier invitations UI

Baseline at ac47484: app, test and e2e TypeScript checks passed; lint reported
131 warnings and zero errors; Node tests 63 passed; Vitest 480 passed in 106 files.
Backend dev exposes the invitation and public lookup routes.

| Task | Status | Commits | Notes |
|---|---|---|---|
| U1 | DONE | `9ee9664` | No manual or locally generated links. 63 Node and 478 Vitest tests passed on a two-worker retry. Lint unchanged. |
| U2 | DONE | $(git rev-parse --short HEAD~1), $(git rev-parse --short HEAD) | Token lookup, locked fields, in-memory token, no referrer, and corrected completion text. 63 Node and 483 Vitest tests passed. Lint unchanged. |
| U3 | DONE | $(git rev-parse --short HEAD~2), $(git rev-parse --short HEAD~1), $(git rev-parse --short HEAD) | Procurement manages invitations; auditors can view them. 63 Node and 488 Vitest tests passed; type checks passed and lint unchanged. |
| U4 | DONE | $(git rev-parse --short HEAD~1), $(git rev-parse --short HEAD) | RFQ invitation states and create control use the saved document ID. 63 Node and 491 Vitest tests passed; type checks passed and lint unchanged. |
| U5 | BLOCKED | `528e184`, `0219a5d` | Docs, schema and feature browser tests complete. Full Playwright and responsive sweep are not green. |

## U5 validation

- App, test and e2e types passed. Lint reported 131 warnings and zero errors,
  matching the baseline. Node passed 63 tests. Vitest passed 491 in 108 files.
- The eight focused invitation and referrer browser tests passed. An isolated
  viewport check passed all 12 invitation cases at 360, 768 and 1280 pixels
  with no horizontal page overflow.
- Full Playwright reported 287 passed, 14 failed and 24 opt-in skips. Nine of
  those failures reproduced on the initial commit, ac47484. The five remaining
  cases all passed on a one-worker retry of this branch.
- The single opt-in responsive sweep reported 12 passed and 12 failed. Budget
  Holder and Finance cases timed out waiting for page elements, while CFO and
  Procurement cases hit their test timeouts during navigation.
- The regenerated backend schema contains all seven invitation-flow operations
  (three in the old flow) across 319 schema paths. The retired manual supplier
  POST is marked 410. The broad static scan matched 192 paths before and after,
  with 41 unmatched literals in both versions and no new unmatched literal.
- No unrelated browser assertions or snapshots were changed. No work was stashed.
