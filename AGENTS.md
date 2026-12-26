# Project instructions

## Design and frontend work

- Use `docs/design-system.md` and `src/design-system/tokens.css` as the shared baseline. Reuse shared UI from `src/design-system/index.ts` and update shared patterns deliberately when a better design benefits multiple workspaces.
- Work from the current running application, shared UI components, actual data and permissions, and latest approved design requirements. Do not use historical mockups or screenshots as design requirements. Follow Green Hill brand identity. Use the original requester summary-card colors, neutral role-specific review and approval cards, and meaningful icons.
- Design for each role’s actual work. Preserve useful content, remove clutter and redundant explanatory copy, and do not add new features, metrics or cards simply to fill space. Use one clear page title, sensible spacing, and consistent navigation, filters, tables, notifications, alerts and decision dialogs.
- Use the shared `AppShell` or `DepartmentHeadFrame`, `Header` and shared page-layout components where appropriate. Keep the sidebar and top navigation consistent, and avoid role-specific shell variants unless there is a justified need.
- Reuse the shared requisition form components across standard, draft, returned and non-catalogue flows. Improve the form layout and visual hierarchy where helpful; editable and read-only values must be clearly distinguishable, and meaningful validation and alerts must remain visible.
- Preserve live data, authorization, existing workflows, filters, navigation, loading/error states and form validation. Do not fabricate data or silently grant access. Record new functionality or unresolved defects as separate issues for review.
- Review page by page and role by role. Test light/dark themes, common viewport sizes, scrolling, keyboard accessibility, and affected end-to-end flows. Use clearly fictional fixtures for visual comparisons; do not alter production data for screenshots.
- Work in the existing frontend and backend repositories using Git branches and small, reviewable commits. Do not create duplicate project folders. Maintain a dated `CHANGELOG.md` entry for meaningful changes and verification; retain reports and before/after evidence in the project archive.

## Commits and pushing

- Commit completed critical changes using the user's configured Git name and email. Check them before committing; if missing, ask for the user's identity rather than inventing it.
<!-- - Never push code. The user performs all pushes. -->
- Do not attribute commits to an assistant or add assistant co-author trailers.
- Stage only the work for the current request. Preserve unrelated local changes.
