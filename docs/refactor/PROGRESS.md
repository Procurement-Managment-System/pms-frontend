# UI Refactor — Progress Log

This file records each refactor phase: the plan, what changed, metrics before → after, and open questions.
Anyone picking up the work (person or agent) starts here.

---

## Phase 0 — Baseline and guardrails

**Status:** DONE — 18 Nov 2026, waiting for review and merge into `dev`.
**Planned branch:** `refactor/phase-0-guardrails`, from `dev`.

### Repository state checked (18 Nov 2026)

- Current branch `dev`, working tree clean, level with `origin/dev` (latest commit `188f082`, a merge into `dev`).
- Other local branches: `eval`, `main`, `proc`, `supplier`. On the remote: `dev`, `dev-clean`, `main`.
- Node 22 (the same as CI). `node_modules` was installed on Windows (for example `@tailwindcss/oxide-win32-x64-msvc`), so lint and build can't run in a Linux environment without a fresh install. See question 4.

### Baseline confirmed

All figures were re-measured from `src/`.

| Metric | Baseline | Notes |
|---|---|---|
| Distinct hex colours in CSS | 1,336 (6-digit) / 1,337 (incl. 3-digit) | |
| Hex colour occurrences (CSS + TSX) | 3,047 | plus 12 in `.ts` files |
| Distinct px values in padding/margin/gap (CSS) | 52 | |
| Tailwind arbitrary values (`x-[...]`) in TSX | 1,359 | |
| Inline `style={{}}` blocks | 90 | |
| Components in `src/components/ui` | 3 | `ApiFeedback`, `Card`, `MetricCard` |
| Status badge / status colour implementations | ~20 | |
| Money formatter implementations | 7 | |
| Files with hand-written `<table>` | 72 | |
| Files with dialogs/modals | 48 | |
| Files with pagination code | 14 | |
| Exact duplicated lines (jscpd, min 8 lines) | 1.66% | 68 clones |
| CSS files / lines | 56 / 23,538 | |
| TS/TSX files over 400 lines | 36 | |

**New findings that affect the plan:**

1. **Icon library:** `react-icons` is imported in **144 files**; `lucide-react` is installed but used in **0 files**. The brief says to standardise on `lucide-react`, which would mean changing 144 files for no visual gain. See question 1.
2. **Dark mode exists:** 72 files use `dark:` classes, theme attributes or `prefers-color-scheme`. Phase 1 tokens must include dark values.

### Planned work, one commit per step

1. `docs:` add this file and `docs/decisions/`:
   - `0001-purple-primary.md`: purple `#704CF3` is primary; the designs supply structure only; green is for success status only.
   - `0002-two-dashboard-templates.md`: Template A (Workspace panels) and Template B (Role overview), with the role list for each.
   - `0003-no-behaviour-change.md`: API calls, permissions, role access and URLs stay the same.
   - `0004-icon-library.md`: filled in once question 1 is answered.
2. `chore:` `scripts/check-ui-metrics.mjs` + `docs/refactor/ui-metrics-baseline.json`.
   - Counts the metrics above. It exits with an error if any count is **higher** than the baseline.
   - `--update` rewrites the baseline when counts have fallen, so improvements are locked in by the PR that makes them.
   - Plain Node with no bash, so it works on Windows and in CI.
   - npm script: `check:ui`.
3. `chore:` `scripts/check-boundaries.mjs`.
   - Reports imports that break the rules (`features → components → design-system`, no feature-to-feature imports).
   - Warning only until Phase 3. It finds nothing today because those folders don't exist yet.
   - npm script: `check:boundaries`.
4. `test:` component testing.
   - Add Vitest, jsdom, React Testing Library, user-event, jest-dom and an axe matcher.
   - `vitest.config.ts` only picks up `src/**/*.test.tsx`, so the existing `tests/*.test.ts` (`node:test`) suite is untouched and `npm test` works as before.
   - One example test for `components/ui/Card`.
   - npm script: `test:ui`.
5. `test:` Playwright.
   - `playwright.config.ts` starts the Vite dev server; one smoke test checks the login page renders.
   - npm script: `test:e2e`. Browsers are installed in CI; locally with `npx playwright install`.
6. `chore:` Storybook (`@storybook/react-vite`).
   - The preview loads the existing global styles so the current purple theme shows, with a light/dark toggle.
   - One story for `Card`.
   - npm scripts: `storybook`, `build-storybook`.
7. `ci:` update `.github/workflows/ci.yml`.
   - Add `check:ui`, `check:boundaries` (warning only) and `test:ui` to the build job.
   - Add a separate `e2e` job.
   - The existing `deploy` job is **not** touched.
8. `chore:` `.github/pull_request_template.md` with the definition-of-done checklist, and `.github/CODEOWNERS` with placeholders.

**Files touched:** new files under `docs/`, `scripts/` and `.github/`; new config files at the root; `package.json` and `package-lock.json` (devDependencies and scripts only); one new test file and one story file next to `components/ui/Card.tsx`. **No page, component, style or behaviour change.**

### Risks

- **`package-lock.json` conflicts:** adding devDependencies changes the lockfile, and the other 5 developers will conflict with it. Merge Phase 0 quickly and tell the team to pull `dev` straight after.
- **Tool versions:** this repo uses Vite 8 and TypeScript 6. Vitest and Storybook must be versions that support Vite 8. I will check before installing. If Storybook doesn't support it yet, I will leave Storybook for later and tell you, not downgrade Vite.
- **Open branches may start failing:** once `check:ui` runs in CI, open PRs that add hex colours or arbitrary values will fail. See question 2.
- **CI time:** the e2e job adds a few minutes. It runs separately and uses caching.
- **Windows machines:** all scripts are Node scripts, so they work for everyone.

### Answers (18 Nov 2026)

1. **Icon library:** keep `react-icons`; remove the unused `lucide-react`. See `docs/decisions/0004-icon-library.md`.
2. **Metrics check:** report only (warning) for one week, until **25 Nov 2026**, then it blocks PRs.
3. **CODEOWNERS:** the project lead owns everything for now; area owners will be added later.
4. **Checks:** run by the agent in a separate clone with a fresh Linux `npm ci`. The developer's folder is not touched.
5. **Merging:** the project lead reviews and merges the Phase 0 PR into `dev`.

### Checks before any change (clean `dev` at `188f082`)

- `npm run lint`: 0 errors, 124 warnings
- `npm run build` (includes `tsc -b`): passes
- `npm test`: 160 tests, 160 pass

### Result

**Commits on `refactor/phase-0-guardrails`:**

1. `docs:` progress log and decision records `0001`–`0004`
2. `chore:` remove unused `lucide-react`
3. `chore:` UI metrics ratchet (`npm run check:ui`), baseline in `docs/refactor/ui-metrics-baseline.json`, enforced from 25 Nov 2026
4. `chore:` import boundary check (`npm run check:boundaries`), warning only until Phase 3
5. `test:` Vitest + React Testing Library + axe-core (`npm run test:ui`), first tests for `ui/Card`
6. `test:` Playwright with a login smoke test (`npm run test:e2e`)
7. `chore:` Storybook 10 with the app's styles and a light/dark toolbar (`npm run storybook`), first stories for `ui/Card`
8. `ci:` the new checks, component tests and a Storybook build in the build job, plus a separate `e2e` job; `deploy` unchanged
9. `chore:` PR template and `CODEOWNERS` (placeholder owner)

**Official baseline (from `check-ui-metrics.mjs`)**, replacing the hand-counted audit figures:

| Metric | Audit | Script baseline | Why it differs |
|---|---|---|---|
| Distinct hex colours in CSS | 1,336 | 1,337 | the script also counts 3-digit hex |
| Hex colour occurrences | 3,047 | 3,060 | the script also counts `.ts` files |
| Distinct px values in padding/margin/gap | 52 | 39 | the audit regex ran across rule boundaries in minified CSS; 39 is correct |
| Tailwind arbitrary values | 1,359 | 1,359 | |
| Inline style blocks | 90 | 90 | |
| TS/TSX files over 400 lines | 36 | 36 | |

**Checks on the finished branch:**

- `npm run lint`: 0 errors, 124 warnings (same as before)
- `npm test`: 160 / 160 pass (same as before)
- `npm run test:ui`: 4 / 4 pass
- `npm run build`: passes
- `npm run build-storybook`: passes (3 `UI/Card` stories)
- `npm run check:ui`: passes
- `npm run check:boundaries`: passes
- `npm run test:e2e`: **not run locally**. The agent environment can't download Playwright's browser. It runs in the new CI `e2e` job; check that job on the first PR.

**For the team after merging:**

- Run `npm install` (new devDependencies).
- Run `npx playwright install chromium` once before using `npm run test:e2e`.
- From 25 Nov 2026, PRs fail if they add raw hex colours, new px spacing values, arbitrary Tailwind values, inline styles or new files over 400 lines.

**Open items:**

- Replace `@OWNER` in `.github/CODEOWNERS` with real GitHub usernames. Until then GitHub shows the file as having unknown owners and requests no reviewers.
- The existing tests create `greenhill-*` cache folders in the repo root when `TEMP`/`TMP` is unset (Linux/macOS). Add them to `.gitignore` or fix the tests in a later PR.

**Next:** Phase 1, design tokens. The plan will be written here for approval first.
