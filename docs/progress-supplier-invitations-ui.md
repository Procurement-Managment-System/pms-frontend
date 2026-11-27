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
| U5 | TODO | | Documentation and final checks |
