# Project instructions

## Design work

- Follow `docs/design-system.md` and `src/design-system/tokens.css`.
- Import shared UI from `src/design-system/index.ts`. Reuse existing components before introducing another one.
- Use `DashboardFrame` for migrated dashboards. Give each page one visible h1 through `PageHeader`; pass headings as props or use `design-system/content.ts` for reusable static copy. Do not store presentation titles in mutable global state.
- The requester reference is `docs/references/requester-dashboard-concept.svg`. Preserve its layout; use green primary actions and GH indigo accents per `docs/decisions/0005-greenhill-brand-colors.md`.
- Migrate one role at a time. Preserve live data, filters, permissions, navigation, loading/error states, and form validation unless the user explicitly changes those requirements.
- Keep a record of completed changes and verification in `CHANGELOG.md`.
- All dashboards and pages use the shared sidebar and `Header` through `AppShell` or `DepartmentHeadFrame`. Keep top navigation consistent through `.reference-topbar-shell`; do not add role-specific header layouts. The older `.reference-navigation` marker scopes migrated main-content presentation, not access to the shared top bar.
- Requisition form content follows `docs/references/requisition-form-reference.png`. Reuse the shared five-step requisition components and `src/styles/requisitionForm.css` across standard, draft, returned and non-catalogue flows. Form-content changes must leave the shared sidebar and top navigation intact.

## Commits and pushing

- Commit completed critical changes using the user's configured Git name and email. Check them before committing; if missing, ask for the user's identity rather than inventing it.
- Never push code. The user performs all pushes.
- Do not attribute commits to an assistant or add assistant co-author trailers.
- Stage only the work for the current request. Preserve unrelated local changes.
