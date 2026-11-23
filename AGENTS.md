# Project instructions

## Design work

- Follow `docs/design-system.md` and `src/design-system/tokens.css`.
- Import shared UI from `src/design-system/index.ts`. Reuse existing components before introducing another one.
- Use `DashboardFrame` for migrated dashboards. Give each page one visible h1 through `PageHeader`; pass headings as props or use `design-system/content.ts` for reusable static copy. Do not store presentation titles in mutable global state.
- The requester reference is `docs/references/requester-dashboard-concept.svg`. Preserve purple actions and the approved summary-card palette.
- Migrate one role at a time. Preserve live data, filters, permissions, navigation, loading/error states, and form validation unless the user explicitly changes those requirements.
- Keep a record of completed changes and verification in `CHANGELOG.md`.

## Commits and pushing

- Commit completed critical changes using the user's configured Git name and email. Check them before committing; if missing, ask for the user's identity rather than inventing it.
- Never push code. The user performs all pushes.
- Do not attribute commits to an assistant or add assistant co-author trailers.
- Stage only the work for the current request. Preserve unrelated local changes.
