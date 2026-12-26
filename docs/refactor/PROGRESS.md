# UI Refactor — Progress Log

This file records each refactor phase: the plan, what changed, metrics before → after, and open questions.
This is a historical phase log. Start current work with [the design system](../design-system.md) and [Green Hill green and indigo](../decisions/0005-greenhill-brand-colors.md). Older purple palette and fixed-layout decisions below are preserved as historical evidence, not active guidance.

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

---

## Phase 1 — Design tokens

**Status:** IN PROGRESS — plan approved 18 Nov 2026.
**Branch:** `refactor/phase-1-tokens`, from `dev` at `dfadd91` (Phase 0 merge, PR #7).

### What exists today (measured 18 Nov 2026)

- **A partial token system already exists.** `src/styles.css` has a Tailwind `@theme inline` block with semantic colours (`surface`, `panel`, `shell`, `content`, `muted`, `subtle`, `line`, `table`, `accent`, `success`, `warning`) and a type scale (`text-xs` … `text-3xl`). Code already uses them as `bg-surface`, `text-muted` and so on. **Phase 1 keeps these names** so existing classes keep working.
- **The semantic values are defined in 7 places with different values.** For example, light `--surface` is `#f2f4fa` (`styles.css`, `shell.css`), `#f6f7f9` (`operations.css`), `rgb(234, 243, 249)` (`nonApproverDashboard.css`), `#f2f5fb` (`uniformity.css`) and `#f5f6fa` (`competitiveSourcing.css`). This is one reason areas look slightly different.
- **Dark theme values exist** as `--gh-dark-*` variables in `styles.css`, and the theme is switched by a `light`/`dark` class on `.app.app-shell` (plus `.department-head-screen.theme-*`).
- **Colours:** 1,462 distinct hex values, 3,060 uses. Purple/violet has 295 shades (973 uses), blue/navy 431, green 208, red 180 and amber 171. Most are used once or twice.
- **Font sizes:** 32 distinct sizes. About 960 uses are **below 12px**: 10px ×522, 9px ×219, 8px ×112, 7px ×60, 6px ×48.
- **Radius:** 47 distinct values. Tailwind's `rounded-lg` (8px, 604 uses), `rounded-xl` (12px, 312) and `rounded-md` (6px, 165) dominate.
- **Shadows:** 74 distinct `box-shadow` values.
- **Control heights:** at least 8 common sizes, 28–42px; the `uniformity.css` token is 30px.
- **Spacing:** Tailwind 4's default 4px scale is already in use (`p-4`, `gap-6` and so on). Its steps 1, 2, 3, 4, 6, 8, 12 are exactly the planned 4, 8, 12, 16, 24, 32, 48px scale, so no Tailwind override is needed.

### Approach: define now, change visuals area by area later

Phase 1 creates the single source of tokens and moves code onto it **without changing how any screen looks**. Visible refinements (unifying the 5 light surface shades, bigger minimum text, taller controls, fewer shades) happen screen by screen in Phases 5–8, each with before/after screenshots. Phase 1 stays safe to merge while the rest of the team keeps shipping.

### Planned tokens (`src/design-system/tokens.css`)

**Brand purple** (the existing values; only the gaps are new):

| Token | Value | Source |
|---|---|---|
| `brand-50` | `#efeaff` | existing (23 uses) |
| `brand-100` | `#e2dbff` | new, fills the gap |
| `brand-200` | `#cbc2ff` | new, fills the gap |
| `brand-300` | `#afa9ff` | existing (14) |
| `brand-400` | `#8980ff` | existing (31) |
| `brand-500` | `#704cf3` | existing (240): **primary** |
| `brand-600` | `#603de6` | existing (17): hover |
| `brand-700` | `#4b2ac7` | existing (38): pressed / strong text |
| `brand-800` | `#3a1fa0` | new, for dark-mode text on tints |
| `brand-900` | `#26156b` | new |

`--color-accent` stays as an alias of `brand-500`, so existing `text-accent`/`bg-accent` keep working.

**Semantic surfaces and text** (same names as today; one definition for each theme):

| Token | Light | Dark |
|---|---|---|
| `surface` (page background) | `#f2f4fa` | `#1d2132` |
| `shell` (sidebar/top bar) | `#edf2f8` | `#32374e` |
| `panel` (cards) | `#ffffff` | `#252a41` |
| `table` (table header / zebra) | `#edf0f8` | `#32374e` |
| `content` (main text) | `#222a40` | `#f1f3f8` |
| `muted` (secondary text) | `#616b82` | `#aab2c5` |
| `subtle` (hints, placeholders) | `#737e94` | `#7f8aa3` |
| `line` (borders) | `#dce1ec` | `#3a4058` |

These are today's main app-shell values. The other area-specific definitions (operations, non-approver dashboard, uniformity, competitive sourcing) **stay as they are in Phase 1** and are removed when each area is refined.

**Status colours** (text / background / border for each, light and dark): `success` (green, from today's `#46c77d` / `#15803d` family), `warning` (amber, `#f1c744` / `#896400`), `danger` (red, `#dc2626` / `#b42318`), `info` (see question 3). Status colours are never used as brand colours.

**Type:** keep today's Tailwind scale (`text-xs` 12px … `text-3xl` 27px) and add semantic roles: `page-title`, `section-title`, `card-title`, `body`, `label`, `caption`, plus the font families (Montserrat, Poppins). **Minimum size token: 12px** (see question 1).

**Radius:** `sm` 6px, `md` 8px, `lg` 12px, `xl` 16px, `pill`. These are Tailwind's `rounded-md`/`lg`/`xl`/`2xl`/`full`, the sizes already used most.

**Shadows:** `shadow-card`, `shadow-popover`, `shadow-modal`, chosen from the most-used existing values.

**Spacing:** CSS variables `--space-1` … `--space-12` that equal Tailwind's steps, for use in plain CSS files. Allowed steps: 1, 2, 3, 4, 6, 8, 12 (4–48px).

**Control heights:** `--control-sm` and `--control-md` (see question 2).

### Planned work, one commit per step

1. `feat:` create `src/design-system/tokens.css` with the tokens above, and import it first in `styles.css`. Move the existing `@theme inline` block and the `--gh-dark-*` variables into it **without changing any value**.
2. `test:` token checks in `tests/designTokens.test.ts`:
   - every token is defined for both light and dark;
   - **WCAG contrast:** `content`, `muted` and status text pass 4.5:1 on `surface` and `panel` in both themes (a failure is reported to you, not silently changed).
3. `chore:` add `scripts/codemods/hex-to-tokens.mjs`. It replaces only hex values that **exactly** equal a token value: 405 uses in 38 files, including `#704cf3` ×240. Tailwind arbitrary values like `bg-[#704cf3]` become `bg-brand-500` (164 of them). Colours that are only *close* to a token are left alone.
4. `refactor:` run the codemod and commit its output **on its own**, so it can be re-run instead of hand-merged.
5. `docs:` add a Storybook "Foundations / Tokens" page: colour swatches in light and dark, the type scale, radius, shadows and spacing.
6. `chore:` lower the metrics baseline (`npm run check:ui -- --update`). Expected: about −400 hex uses, −164 arbitrary values, a few fewer distinct colours.
7. `docs:` update `README.md` and `docs/layouts.md` with how to use tokens, and record results here.

**Visual change: none.** An exact hex value replaced by a variable holding the same value renders identically. Checked with the Storybook build and before/after screenshots of the main dashboards.

### Risks

- **Merge conflicts from the codemod:** it touches 38 files other people may be editing. To limit this: the codemod is a separate commit, merge it fast, and anyone with an open branch runs `node scripts/codemods/hex-to-tokens.mjs` after pulling `dev` and gets the same result.
- **Cascade differences:** a variable must be defined wherever it is used. Brand and status tokens go on `:root` through `@theme`, so they are defined everywhere, including the Department Head screens and supplier invitation pages that sit outside `.app-shell`.
- **Dark mode:** semantic tokens switch on the existing `.dark` / `.theme-dark` classes; no new mechanism is added.

### Answers (18 Nov 2026)

1. **Minimum text size:** 12px (`--text-min`). Smaller sizes are raised screen by screen in Phases 5–8.
2. **Control height:** 40px standard (`--control-height-md`), 32px compact (`--control-height-sm`).
3. **Info status colour:** blue. Purple always means brand / action.

Note: `dev` at `dfadd91` also contains 3 catalogue commits from a teammate. They added 1 Tailwind arbitrary value (1,359 → 1,360); the ratchet reported it as a warning.

### Result

**Status:** DONE — 18 Nov 2026, waiting for review and merge into `dev`.

**Commits on `refactor/phase-1-tokens`:**

1. `feat:` `src/design-system/tokens.css`: brand scale, status colours (light and dark), radius, shadows, type roles, spacing steps and control heights. The existing `@theme` block and dark palette moved in unchanged; the app shell and Department Head light themes now share one light palette.
2. `test:` `tests/designTokens.test.ts`, 8 tests for completeness and WCAG contrast.
3. `chore:` `scripts/codemods/hex-to-tokens.mjs`.
4. `refactor:` codemod output: 380 values in 35 files.
5. `docs:` Storybook **Foundations / Tokens** page.
6. `chore:` metrics baseline lowered.
7. `docs:` README, `docs/layouts.md` and this log.

**Metrics** (from `dev` at `dfadd91`):

| Metric | Before | After |
|---|---|---|
| Hex colour occurrences | 3,060 | **2,654** (−406) |
| Distinct hex colours in CSS | 1,337 | **1,319** (−18) |
| Tailwind arbitrary values | 1,360 | **1,207** (−153) |
| Distinct spacing px values | 39 | 39 |
| Inline style blocks | 90 | 90 |
| Files over 400 lines | 36 | 36 |

**Visual change: none.** The token file only moved existing values. Each codemod replacement points at a fixed token with the same value. Building before and after showed the compiled CSS differs only in referencing those values through variables. All 19 new class names compile: 17 as utilities and 2 inside `@apply`, with no unknown-utility errors.

**Checks:** lint 0 errors (124 warnings, unchanged); `npm test` 168/168 (160 existing + 8 token tests); `npm run test:ui` 4/4; build, Storybook build, `check:ui` and `check:boundaries` all pass. Playwright again runs in CI only.

**Found during this phase, for later phases:**

- **Subtle grey contrast:** `--gh-light-subtle` (`#737e94`, hints and placeholders) is 3.7:1 on the page background and 4.1:1 on cards, below the 4.5:1 guideline for normal text. A test holds it at its current level. Darkening it to about `#5f6a80` would pass, but that is a visible change, so it needs your go-ahead (suggested for Phase 2, with the form controls).
- **Near-duplicate purples** remain: for example `#5d3de0` used as a hover next to `brand-600` (`#603de6`), and `#e3dbff` next to `brand-100` (`#e2dbff`). These are unified screen by screen in Phases 5–8, with screenshots.
- **The semantic colours are still redefined per area** in `operations.css`, `nonApproverDashboard.css`, `uniformity.css` and `competitiveSourcing.css` (different light surface shades). These definitions are removed when each area is refined.
- **The codemod left hex values inside JavaScript strings** (chart colours, inline styles): about 25 uses. Phase 4's `ChartCard` will read token colours instead.
- 30 of the touched files were already not Prettier-formatted; they were left that way to keep the diff small. CI does not run `format:check`.

**For the team after merging:** nothing to install. On a branch that conflicts, take your version of the file and run `node scripts/codemods/hex-to-tokens.mjs`.

**Next:** Phase 2, primitives (`Button`, `Input`, `Select`, `Dialog` …). The plan will be written here for approval first.

---

## Phase 2 — Primitives

**Status:** DONE — 18 Nov 2026. PR 2a and 2b merged; PR 2c waiting for review.
**Planned branches:** three small PRs, see "Split" below, each from `dev`.

### What exists today (measured 18 Nov 2026)

| Element | Today | Notes |
|---|---|---|
| Buttons | 1,172 `<button>` in 150 files | 55 purple primary buttons styled with Tailwind alone use **31 different size/shape combinations**; many more are styled in CSS files |
| Text inputs | 409 `<input>` in 100 files | 49 native date inputs, 51 checkboxes, 9 radios |
| Selects | 260 `<select>` in 82 files | One shared chevron style is forced on all of them by a global rule in `styles.css` |
| Text areas | 89 | |
| Dialogs | 50 `role="dialog"` in 37 files, 8 native `<dialog>`, 26 hand-made overlays | **None traps keyboard focus**; only 8 files close on Escape |
| Tabs | 33 `role="tablist"` | each built by hand |
| Tooltips | 1 `role="tooltip"`, 256 `title=` attributes | `title` tooltips don't work with keyboard or touch |
| Switches | 3 `role="switch"` | |
| Loading | 9 spinners, 13 pulse placeholders | all one-off |
| Shared pieces | `FormField` + `SectionCard` (`components/requisitions/formPrimitives.tsx`, used in 3 files), `DashboardEmptyState`, `BudgetEmptyState`, `ToastViewport` + `useToast`, `ApiFeedback`, `Card`, `MetricCard` | starting points, not yet general |

### Approach

- **Build the primitives; don't adopt them across pages yet.** Phase 2 adds new components with stories and tests. Existing screens keep their current markup, so **nothing on screen changes** except the hint-grey fix (question 1). Pages move onto the primitives area by area in Phases 3–8, each with screenshots. That keeps every PR in this phase small and conflict-free.
- **Native elements first.** `Select`, `DatePicker`, `Checkbox`, `Radio` and `NumberInput` wrap the browser's own controls, styled with tokens. They work with keyboards, screen readers and phones for free, and the app already uses native controls. `Dialog` uses the native `<dialog>` element with `showModal()`, which gives a real modal: background blocked, focus kept inside, Escape closes, focus returns to the opening button.
- **No new runtime dependencies.** Variants use a small `cx()` class helper in `src/lib/cx.ts` and plain variant maps.
- **Tokens only:** colours from `brand-*`, semantic and status tokens; heights `--control-height-md` (40px) and `--control-height-sm` (32px); `rounded-control` / `rounded-card`; text no smaller than 12px. Light and dark both work through the semantic tokens.
- **Icons** come from `react-icons` (decision 0004).

### Folder layout

```text
src/design-system/ui/
  Button/
    Button.tsx
    Button.test.tsx
    Button.stories.tsx
    index.ts
  …one folder per component…
  index.ts            # re-exports every primitive
src/lib/cx.ts         # joins class names, drops falsy values
```

Pages import from `src/design-system/ui` only. The existing `components/ui/Card`, `MetricCard` and `ApiFeedback` stay where they are for now. They are replaced by `Panel`, `StatCard` and `EmptyState` / `Spinner` in Phases 4–5, where their dashboards are refined with screenshots.

### Components and what each must do

**PR 2a — actions and feedback**

| Component | Variants and states | Accessibility |
|---|---|---|
| `Button` | `primary`, `secondary`, `outline`, `danger`, `ghost`; `md` 40px / `sm` 32px; icon left/right; `loading` (spinner, keeps width, blocks clicks); `disabled`; `fullWidth` | `type="button"` by default (no accidental form submits); `aria-busy` while loading; visible purple focus ring |
| `IconButton` | same variants and sizes, square | `aria-label` **required** by the types |
| `Spinner` | `sm` / `md` | `role="status"` with a hidden label |
| `Skeleton` | line, block, circle | `aria-hidden`; respects reduced motion |
| `Badge` | `neutral`, `brand`, `success`, `warning`, `danger`, `info`; optional dot | text always present (colour is never the only signal) |
| `Avatar` | image or initials; `sm` / `md` | `alt` / `aria-label` with the person's name |
| `EmptyState` | icon, title, description, optional action | heading level configurable |
| `Toast` | `success`, `error`, `info`; auto-dismiss + close button | `role="status"` (`alert` for errors); pauses on hover |

**PR 2b — form controls**

| Component | Variants and states | Accessibility |
|---|---|---|
| `FormField` | label, required marker, hint, error; wraps any control | label linked with `htmlFor`; hint and error linked with `aria-describedby`; `aria-invalid` on error |
| `Input`, `SearchInput` | `md` / `sm`; leading/trailing icon; error; disabled; read-only | works inside `FormField`; search has a clear button with a label |
| `Textarea` | resizable; optional character count | count announced politely |
| `Select` | native, token-styled chevron; error; disabled | native keyboard behaviour |
| `Checkbox`, `Radio` (+ `RadioGroup`) | checked, indeterminate (checkbox), disabled, error | group uses `fieldset` / `legend` |
| `Switch` | on/off, disabled | `role="switch"`, `aria-checked` |
| `DatePicker` | native date input, token-styled; min/max | native date keyboard behaviour |
| `NumberInput` | min/max/step; right-aligned; optional currency prefix (`UGX`) | `inputMode="decimal"` |

**PR 2c — overlays and navigation**

| Component | Variants and states | Accessibility |
|---|---|---|
| `Dialog` | header (title, description, close), body, footer slot; `sm` 400px / `md` 560px / `lg` 720px; `danger` tone | native `<dialog>` modal; Escape closes; focus returns to the trigger; title is the accessible name |
| `Drawer` | right-side panel; `md` / `lg` | same as `Dialog` |
| `Tooltip` | top / bottom / start / end | shows on hover **and** keyboard focus; `role="tooltip"` + `aria-describedby`; never the only place information lives |
| `Tabs` | underline style; optional count per tab | `tablist`/`tab`/`tabpanel` roles; arrow keys move between tabs |
| `FilterPills` | the "All (12) / Pending (6) / Approved (4)" pill row from the designs; single select | radio-group semantics; counts read out with labels |
| `Card` (new, in `design-system/ui`) | padding `md` 24px / `sm` 16px; optional border/shadow | plain container; `Panel` (with title and actions) comes in Phase 4 |

Every component gets:

- **Storybook stories** for every variant and state, including long text, plus one "Primitives overview" story.
- **Component tests:** rendering, keyboard behaviour, disabled/loading blocking clicks, the label wiring, and an axe accessibility check.

### Split into three PRs

Each PR is small enough to review in one sitting, and they never touch the same files:

1. `refactor/phase-2a-actions`: `cx()`, `Button`, `IconButton`, `Spinner`, `Skeleton`, `Badge`, `Avatar`, `EmptyState`, `Toast`, plus the hint-grey fix if approved
2. `refactor/phase-2b-forms`: form controls
3. `refactor/phase-2c-overlays`: `Dialog`, `Drawer`, `Tooltip`, `Tabs`, `FilterPills`, `Card`

Each PR ends with all checks green and this log updated.

### Risks

- **jsdom doesn't implement `<dialog>`'s `showModal()`.** The test setup adds a small polyfill. Real focus and Escape behaviour are then checked in Playwright (CI).
- **Global CSS overrides:** some rules in `styles.css` target every `select`, `input` or `button` inside the app shell (for example, the forced chevron and `!important` padding on selects). They could restyle the new primitives once adopted. The primitives carry their own class names, and each override is listed and scoped to "legacy" markup when its area is migrated, not in this phase.
- **Unused components for a while:** the primitives aren't used by pages until Phase 3+. Storybook and tests keep them honest meanwhile.

### Answers (18 Nov 2026)

1. **Hint grey:** change `--gh-light-subtle` from `#737e94` to `#667085` (PR 2a).
2. **Three PRs:** 2a actions and feedback → 2b form controls → 2c overlays and navigation.
3. **Date picker:** native browser date input, styled with tokens.

### PR 2a — actions and feedback: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-2a-actions`, waiting for review and merge into `dev`.

**Commits:**

1. `fix:` hint/placeholder grey `#737e94` → `#667085` (4.5:1 on the page background, 5.0:1 on cards). The token test now requires 4.5:1. **The only visible change in this PR.**
2. `fix:` Storybook frame: stories keep their natural height (`.app.app-shell` is a full-height grid that was stretching them).
3. `feat:` `Button`, `IconButton`, `Spinner`, the `cx()` helper and a `--color-danger-hover` token.
4. `feat:` `Skeleton`, `Badge`, `Avatar`, `EmptyState`, `Toast` / `ToastRegion`, the `ui/index.ts` barrel and a `UI/Overview` story.

**Checked in a real browser:** Storybook screenshots in Chrome, light and dark, for the overview, button examples, toasts, empty state and loading skeletons. The components render with token colours in both themes.

**Checks:** lint 0 errors (124 warnings, unchanged); `npm test` 169/169; `npm run test:ui` 58/58 in 10 files (axe check on every interactive component); build, Storybook build, `check:ui` and `check:boundaries` pass.

**Notes for later phases:**

- The app already turns off animations inside `.app.app-shell` when the user's device asks for reduced motion. That's correct; `Spinner` and `Skeleton` follow it as well.
- No page uses the new primitives yet. The first adoption is the app shell in Phase 3.

**Next:** PR 2b, form controls (`FormField`, `Input`, `SearchInput`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch`, `DatePicker`, `NumberInput`).

### PR 2b — form controls: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-2b-forms`, waiting for review and merge into `dev`.

**Commits:**

1. `fix:` three app-wide `!important` field rules now skip elements marked `[data-ds]`: the select chevron and padding and the dark-theme field colours (`styles.css`), and the minimum height and padding (`uniformity.css`). New primitives carry the marker; no existing control does, so **no existing screen changes**.
2. `feat:` `FormField` (wires the label, hint, error, required and disabled into the control automatically), `Input`, `SearchInput`, `Textarea`, `Select`, `DatePicker`.
3. `feat:` `Checkbox`, `RadioGroup`, `Switch`, `NumberInput`, plus the "request details form" and "control states" stories.

**Checked in a real browser (Chrome, light and dark):** the request-details example form and every control state. Found and fixed along the way:

- Selects looked read-only (grey), because browsers treat every `<select>` as read-only. Selects now skip that style, with a test.
- In dark mode the old field rule hid the red error border. The new controls opt out of it and use the same dark field colour from tokens.
- The switch knob turned dark in dark mode, because a legacy rule repaints every `.bg-white`. The knob uses `bg-(--color-white)`.

**Checks:** lint 0 errors (124 warnings, unchanged; 0 in the new code); `npm test` 169/169; `npm run test:ui` 113/113 in 18 files; build, Storybook build, `check:ui` and `check:boundaries` pass.

**Known legacy rules to clear when areas migrate** (they will still affect the new controls inside those areas):

- `.department-head-screen .purchase-main input { font-size: 13px !important }` (`createPurchaseRequest.css`)
- `#root textarea { line-height: 1.5 !important }` (harmless; matches the primitive)
- `svg:has(> path[d^='m6 9 6 6'])` sizes every chevron-down icon to 11px (`styles.css`); the `Select` chevron follows it.
- Legacy dark rules that repaint `.bg-white`, `.bg-gray-50` and so on: use token classes in new code.

**Next:** PR 2c, overlays and navigation (`Dialog`, `Drawer`, `Tooltip`, `Tabs`, `FilterPills`, `Card`).

### PR 2c — overlays and navigation: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-2c-overlays`, waiting for review and merge into `dev`. **This completes Phase 2.**

**Commits:**

1. `fix:` form error messages no longer rely on bold `<p>` text (see the first legacy finding below).
2. `feat:` `Dialog` and `Drawer` on the native `<dialog>` element, sharing `ModalShell`; `--modal-width` / `--modal-max-height` tokens; a jsdom `showModal()` stand-in for tests.
3. `feat:` `Tooltip`, `Tabs`, `FilterPills`, `Card` (design-system version).

**Checked in a real browser (Chrome):** the approve-requisition dialog (light and dark), the filters drawer, the list filter row and the section tabs (dark). Found and fixed:

- The dialog footer looked faded: a global `footer { … opacity-65 }` rule in `styles.css` applies to **every** `<footer>`. The dialog footer resets it (with a test).
- Bold text inside the dialog showed as normal weight (see below).
- Filter pill names read "All(12)" to screen readers. The label and count are now one piece of text: "All (12)".

**Checks:** lint 0 errors (124 warnings, unchanged); `npm test` 169/169; `npm run test:ui` 147/147 in 26 files; build, Storybook build, `check:ui` and `check:boundaries` pass.

### Legacy CSS findings that need a decision (not changed in Phase 2)

1. **Bold text on `p`, `td`, `li` and `dd` is silently ignored app-wide.** `.app.app-shell :is(p, td, li, dd) { font-weight: 400 }` in `styles.css` is unlayered, so it beats every Tailwind `font-medium` / `font-semibold` / `font-bold` class on those elements. Any screen whose code asks for bold paragraph or table-cell text shows normal text today. Fixing it (for example `:where()` around the selector, or moving legacy CSS into a lower `@layer`) would make those intended weights appear: a visible change on many screens. **Suggested:** fix it in Phase 3 together with the app shell, with before/after screenshots.
2. **Every `<footer>` gets a top margin, 65% opacity and grey text** from one global rule in `styles.css` (written for one card's footer). Same suggestion: scope it to its card in Phase 3.
3. **Unlayered legacy CSS generally beats Tailwind utilities.** Until legacy CSS is layered, new code inside the app shell should rely on the primitives, which already handle the known cases, and screenshot-check anything new.

### Phase 2 summary

- **26 primitives** in `src/design-system/ui`, each with stories and tests: actions and feedback (8), form controls (11), overlays and navigation (6, plus the shared `ModalShell`).
- **147 component tests** (axe check on each interactive component), up from 4.
- **No existing screen changed** apart from the hint-grey readability fix.

**Next:** Phase 3, the router and app shell. The plan will be written here for approval first.

---

## Phase 3 — Router and app shell

**Status:** IN PROGRESS — plan approved 18 Nov 2026. Working on PR 3a.
**Starts from:** the latest `dev` (pull first: `App.tsx` is the file most often edited by the team).

### What exists today (measured 18 Nov 2026)

**Navigation**

- **Most pages have no web address of their own.** In the main app (`AdminApp` in `App.tsx`), clicking a sidebar link sets a `page` value (for example `"Approval queue"`) and saves it in browser history, but the address bar stays at `/`. Refreshing goes back to the role's landing page, and you can't bookmark or share a link to a page. 51 page names are switched on with 94 `page === '…'` checks.
- **Exceptions with real addresses** (all must keep working):
  - main app: `/drafts`, `/requisitions/new`, `/requisitions/:id/edit`, `/external-approval/:token`, `/committee-evaluation/:token`;
  - query parameters: `?requestId=`, `?deliveryRequisitionId=`, `?contractId=`, `?contractPreview=`, `?supplierInvitation=`, `?supplierOnboarding`, `?previewRole=`, `?view=`;
  - **the Department Head workspace already uses real addresses**: `/department-head/approvals`, `/department-head/purchase-requests`, `/department-head/new-request`, `/department-head/create-request`, `/department-head/drafts`, `/department-head/notifications`, `/department-head/reports`, `/department-head/profile`, `/department-head/help-support`, `/department-head/item-categorization`, `/department-head/technical-specifications`, `/department-head/requests/:id`, `/budgets`, `/budgets/:id`, `?request=`, `?draft=`, `?budgetMetric=`, `?demo=1`.
- 12 files read or write `window.location` / `history` directly.

**Layouts**

- `AppShell` picks one of two sidebars: `Sidebar` (591 lines) for the non-approver roles, `OperationalSidebar` (199) for the others. `Header` is 490 lines.
- **The Department Head has a separate workspace** (`DepartmentHeadWorkspace.tsx`, 592 lines) with its own `DepartmentHeadSidebar`, `DepartmentHeadHeader`, page switching and `createPurchaseRequest.css` (4,153 lines).
- `App.tsx` (1,155 lines) holds session checking, theme, language, role preview, navigation, 20+ pieces of page state and the page switch.

### Approach

Four PRs, safest first. Each has screenshots of every role before and after.

**PR 3a: screenshot safety net (no app change).** `e2e/roles.spec.ts` signs in as each role by standing in for the backend's session and data responses inside Playwright (no real backend needed), opens the landing page and the main sidebar pages, and saves screenshots. Saved once from today's `dev` as the **baseline**, these screenshots are what later PRs are compared against, in CI and locally. Covers both themes and widths 1440 / 1024 / 390.

**PR 3b: real addresses for every page (behaviour improvement, question 1).**

- Add `react-router` (data router) with one route table, `src/app/routes.ts`, mapping each of the 51 page names to a path (`Approval queue` → `/approvals`, `Purchase orders` → `/purchase-orders`, …). Same names and permission checks as `navigation.ts`.
- `navigate('Approval queue')` keeps working for every caller but now changes the URL. Refresh keeps you on the page; links can be shared; Back/Forward work as before.
- **Every existing address and query parameter keeps working** (list above). The Department Head's existing paths become routes unchanged.
- A role that opens a page it can't see is sent to its landing page, as today.
- Tests: every page name ↔ path round trip, every legacy address, the permission redirect, and Back/Forward.

**PR 3c: split `App.tsx` (no visible change).**

- Session check, theme, language, role preview and notifications move to `src/app/providers/`.
- Each area's pages become lazy-loaded route modules under `src/app/routes/`.
- The 20+ page state values (`selectedRequestId`, `sourcingDraftId`, …) move into the URL or into the page that owns them.
- Goal: `App.tsx` under 150 lines and no merge-conflict hotspot. The import-boundary check becomes strict.

**PR 3d: one app shell (question 2).**

- One `Sidebar` component with two looks, `workspace` (today's non-approver sidebar) and `operations` (today's operational sidebar), chosen by role config. Same items, order, icons, counts and collapse behaviour as today, built from the Phase 2 primitives.
- One `Topbar` replacing `Header` and `DepartmentHeadHeader`: search, notifications, theme, language, profile and role preview.
- `PageHeader` (eyebrow, title, subtitle, actions, back link) for use on pages from Phase 4 on.
- The Department Head workspace renders inside the shared `AppShell`, keeping its addresses and the operations look.
- Tests: each role sees exactly the same navigation items as before (extends the existing `sidebar`, `navigation`, `operationalSidebar` and `roleProfiles` tests); screenshots compared with the 3a baseline.

**Also in 3d, with screenshots (question 3):** fix the two legacy CSS problems found in Phase 2.

- Bold text ignored on `p`/`td`/`li`/`dd` across the app.
- Every `<footer>` faded to 65%.

### Risks

- **Behaviour change (3b):** the URL changes as people navigate. Old links and bookmarks still work; the route tests cover each one.
- **Hidden coupling:** pages that read `window.location` themselves (12 files). Each one is listed in 3b and either moved to router hooks or covered by a test.
- **Conflicts:** 3b and 3c touch `App.tsx`. Each is merged quickly, and the team is told before 3c starts, so nobody else edits `App.tsx` that day.
- **Department Head move (3d):** that workspace has its own large CSS file. Its look is kept and checked against the baseline screenshots; only the shared frame changes.
- **Session stand-in for screenshots:** the stand-in responses must match the real API's shape. They are built from the existing types in `src/api` and `src/types`, and a backend change that breaks them shows up as a failing screenshot test, not as a silent difference.

### Answers (18 Nov 2026)

1. **Real web addresses:** yes, every page gets its own path; every existing address keeps working.
2. **Department Head:** moves into the shared app shell in PR 3d, keeping its look and addresses.
3. **Legacy CSS fixes** (ignored bold text, faded footers): yes, in PR 3d with before/after screenshots.
4. **Latest `dev`:** pulled at `1793094` (PR 2c merge). It includes Ishimwe's `866609d`, which stands in for `/api/auth/session/` in the Playwright login test; PR 3a builds on the same approach.

**Backend impact (checked):** none. API calls don't change. Production's `Caddyfile` already serves `index.html` for any path (`try_files {path} /index.html`). The only frontend links the backend builds, `FRONTEND_URL?supplierInvitation=<token>` (`requisitions/sourcing.py`) and the post-login redirect to `FRONTEND_URL` (`shared_auth/views.py`), keep working.

### PR 3a — screenshot safety net: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-3a-screenshots`, waiting for review and merge into `dev`. **No app code changed.**

**Commits:**

1. `test:` `e2e/support/mockApi.ts`, a backend stand-in for browser tests:
   - signs in with given role names;
   - gives known endpoints valid empty data (for example the built-in empty admin dashboard);
   - answers single-object endpoints whose empty shape isn't known as unavailable (503), so pages use their own fallback;
   - answers everything else with an empty list, or an empty page for `?page=` requests;
   - refuses all writes.

   Also starts the clock at a fixed date (18 Nov 2026, 09:00) and sets the theme. Adds `tsconfig.e2e.json` (checked by `tsc -b`) and `PLAYWRIGHT_CHROME_PATH` for using an installed Chrome.
2. `test:` `e2e/roles.spec.ts`. For each of the 10 roles: the landing screen at 1440, 1024 and 390px, the landing screen in dark theme, and every sidebar page (including fold-out groups) at 1440px. **50 tests, 141 screenshots**; fails on script errors or sideways scrolling. CI uploads the screenshots as the **`ui-screenshots`** artifact on every PR.

**Run:** 50/50 pass (Chrome, in the agent's workspace). Lint 0 errors (124 warnings, unchanged); `tsc -b` passes; `npm test` 169/169.

**How to compare UI changes:** download the `ui-screenshots` artifact from the PR's CI run and from `dev`'s, and compare screens with the same name (for example `procurement-officer--landing--desktop-light.png`). Automatic pixel comparison needs reference images made on GitHub's own runners (fonts differ elsewhere). That is a follow-up: run once with `--update-snapshots` in CI and commit the images.

### Bugs found while building 3a (existing, not caused by the refactor)

**The app has no error boundary, so one unexpected backend answer blanks the whole screen.** With empty or unavailable data, these crash the entire app to a white page:

| Where | Endpoint | Error |
|---|---|---|
| System Admin (every screen) | `/api/configuration/workspace/` (non-object answer) | `reading 'organisational_units'` |
| System Admin → Organisations | `/api/configuration/organisation-import/preview/` | `reading 'find'` (`OrganisationUpload.tsx`) |
| Department Head (every screen) | `/api/department/dashboard/` | `reading 'name'` |
| Finance (every screen) | `/api/finance/budget-dashboard/` | `reading 'allocated'` |
| Budget Holder → Budget | a list endpoint answered with a page object | `items.map is not a function` |

The real backend sends the right shapes today, so users don't normally see this. But a backend error, a timeout returning an HTML page, or an API change would turn into a white screen with no message. **Suggested for PR 3c:**

- an app-level error boundary ("Something went wrong — reload"), plus one per page, so a broken page leaves the sidebar working;
- the response checks the admin dashboard already has (`api/admin-dashboard/schema.ts`), for the endpoints above.

### PR 3b — a web address for every page: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-3b-addresses`, waiting for review and merge into `dev`.

**Change in a short sentence:** clicking a sidebar link now puts that page's address in the address bar (`/approval-queue`, `/purchase-orders`, …), so **refresh keeps you on the page, links can be shared, and Back/Forward follow the pages**. Every address that worked before still works.

**Commits:**

1. `feat:` `src/app/routes/pagePaths.ts`: an explicit address for all 68 page names plus "Other request", and `tests/pagePaths.test.ts` (11 tests).
2. `feat:` `App.tsx`: four small changes. The starting page comes from the address; Back/Forward read the address; navigation pushes the page's address; switching the previewed role starts at `/`. One more: an address the role can't open shows the landing page, as before, and the address is corrected.
3. `test:` `e2e/addresses.spec.ts`, 20 browser tests: new behaviour plus every old address.

**Design choice:** this PR does **not** add `react-router` yet. Today the page is held in `App.tsx`, and several pages also change the address themselves. Putting a router in front of that now would mean two sources of truth. PR 3b makes the address reflect the page with the smallest possible change. PR 3c, which splits `App.tsx` into route modules, is where `react-router` comes in, using this same address table.

**Checked:**

- 20/20 address tests and 50/50 role tests pass in Chrome.
- **Screenshots compared with the 3a baseline:** 131 of 141 are pixel-identical. The other 10 differ only by sub-pixel rendering (a blinking text cursor, the hover state of the last button clicked). Checked by eye: no visible difference.
- `npm test` 180/180; lint 0 errors (124 warnings, unchanged); `tsc -b`, `check:ui` and `check:boundaries` pass.

**Also found:** the supplier invitation page (`?supplierInvitation=`) crashes on an empty answer from `/api/requisitions/supplier-invitations/<token>/` (`reading 'flatMap'`). Same no-error-boundary problem as the 3a list.

**Small data quirk (harmless, not changed):** the Budget Holder's page list contains "My Drafts" twice.

### PR 3c-1 — error safety net: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-3c1-error-boundaries`, waiting for review and merge into `dev`.

PR 3c is split in two: **3c-1** (this, small: error boundaries) and **3c-2** (splitting `App.tsx` and adding `react-router`).

**What changes for users:** only what happens when something breaks. A page that crashes now shows **"This page couldn't load"** with **Try again** and **Go to dashboard**, and the sidebar, header and other pages keep working. A crash outside any page shows **"Something went wrong"** with **Reload**. Before, both were a white screen.

**Commits:**

1. `feat:` `src/app/errors/`: `ErrorBoundary` (resets when its `resetKeys` change), `PageErrorFallback`, `AppErrorFallback`, plus 5 unit tests.
2. `feat:` boundaries in place:
   - app level in `main.tsx`;
   - page level inside `<main>` in `App.tsx` (resets on page / open request);
   - around the Department Head page switch, since those pages draw their own sidebar (resets on view / request).
3. `test:` `e2e/errors.spec.ts` (6 tests). It sends the exact broken answers from the 3a findings and checks a message appears and the sidebar keeps working. The backend stand-in gains `overrides`. Address tests are steadier under load (they wait for fold-out groups; 60s for the first, compiling load).

**Checked:**

- 6/6 crash tests, 20/20 address tests, 50/50 role tests and the login test pass in Chrome. Address and crash tests also pass with 6 parallel browsers and a cold dev-server cache.
- **Screenshots vs the 3a baseline:** 136 of 141 pixel-identical; the other 5 are the known sub-pixel noise (cursor, hover).
- `npm test` 180/180; `npm run test:ui` 152/152 in 27 files; lint 0 errors (124 warnings, unchanged); `tsc -b`, `check:ui`, `check:boundaries` pass.

**Still to do (separate from the refactor):** the underlying causes. Endpoints that crash on an unexpected answer should check the response shape, as `api/admin-dashboard/schema.ts` already does. The boundary now limits the damage, but the page still can't show its data.

**Next:** PR 3c-2, splitting `App.tsx` into providers and route modules with `react-router`. Ask the team not to edit `App.tsx` while it is in progress.

### PR 3c-2 — split `App.tsx`: result

**Status:** DONE — 18 Nov 2026, branch `refactor/phase-3c2-split-app`, waiting for review and merge into `dev`. **No behaviour change.**

**Commits:**

1. `refactor:` `App.tsx` 1,186 → **54 lines**. It now reads top to bottom: public links → session check → login or "access not configured" → Department Head workspace or main app. New modules:
   - `src/app/public/publicLinks.tsx`: the four sign-in-free links;
   - `src/app/session/useSession.ts` and `AccessNotConfigured.tsx`;
   - `src/app/admin/AdminApp.tsx`: the main app, moved unchanged;
   - `src/app/preferences/useThemePreference.ts`: **one** theme hook for the main app and the Department Head workspace, which each had their own copy;
   - `src/app/preferences/useLanguagePreference.ts`.
2. `refactor:` `src/app/admin/useAdminNavigation.ts` (370 lines): page, open request/delivery/draft, workflow stage, Back/Forward, address sync and the `navigate` / `open…` functions, moved unchanged out of `AdminApp` (now 778 lines, mostly the page switch).
3. `test:` the browser-test theme helper uses the app's own storage key.
4. `ci:` the import-boundary check is now **strict**.

**Changes from the original Phase 3 plan (recorded here so they aren't lost):**

- **`react-router` is not added yet.** Navigation already works through the 3b address table and `useAdminNavigation`. A router would sit unused in front of it. It comes in when the first area becomes route modules (Phase 6, list pages), using the same table.
- **The page switch (≈560 lines) and per-page state stay in `AdminApp` for now.** They move out area by area in Phases 6–8, together with each area's refactor and screenshots, which is lower risk than one big move. `AdminApp.tsx` therefore still counts as a file over 400 lines.

**Checked:**

- **77/77 browser tests** (50 role, 20 address, 6 crash, 1 login) pass in Chrome on this exact branch.
- **Screenshots vs the 3a baseline:** 131 of 141 pixel-identical. The other 10 are rendering noise; the largest differs by at most 3/255 per pixel and was checked by eye.
- Both refactor commits compile on their own (`tsc -b`). `npm test` 180/180; `npm run test:ui` 152/152; strict `check:boundaries` and `check:ui` pass (hex count 2,654 → 2,653).
- Lint: 0 errors, **125 warnings** (was 124). The one new warning is an existing line now seen in a new file (`react(purity)`: the Finance/CFO Reports header computes "now" during render). Not new code; left as is.

**Next:** PR 3d, one app shell (sidebar, top bar, page header), the Department Head inside it, and the two legacy CSS fixes. The plan will be written here for approval first.

---

## Phase 3d — one app shell and the legacy CSS fixes

**Status:** PLAN — waiting for approval. No code has been changed.

### What exists today (measured 18 Nov 2026, 103 screens across all 10 roles)

**Legacy CSS**

- **Bold text ignored:** three unlayered rules in `styles/typography.css` set `font-weight: 400` on every `p`, `td`, `li` and `dd` inside `.app.app-shell`, `.department-head-screen` and `.auth-page`. They beat Tailwind's `font-medium` / `font-semibold` / `font-bold`. **145 elements on 36 screens** ask for bold and don't get it. For example, PO numbers and amounts on CFO → Purchase orders, and the setting names on six roles' Settings pages.
- **Faded footers:** the `footer { … opacity-65 }` rule in `styles.css` (components layer) applies to every `<footer>`. **28 footers on 17 screens** are faded (for example Department Head → Approvals, Supplier → My Quotations, Budget Holder → Budget). The app's own "Greenhill Schools" footer, the rule's apparent target, is faded on **none** of them.
- **Tried in the browser workspace** (not committed), with before/after screenshots:
  - layering the `p`/`td`/`li`/`dd` rule makes the intended bold appear (CFO PO table, Settings): an improvement;
  - layering the **input/select** rule as well made dropdown text bold (Budget Holder → Budget), which is heavier and not an improvement. **The input rule is therefore left alone.**

**Shell**

- `AppShell` gives `Sidebar.tsx` (591 lines) to System Admin, General User and Supplier, and `OperationalSidebar.tsx` (199 lines) to everyone else. **The Department Head's sidebar already wraps `OperationalSidebar`** (`DepartmentHeadSidebar.tsx`).
- `Sidebar.tsx` has 7 per-role style flags (`executiveStyle`, `financeStyle`, `budgetHolderStyle`, `procurementStyle`, `storeManagerStyle`, `supplierStyle`, `activeModuleStyle`). Only System Admin, General User and Supplier ever reach it, and `AppShell` forces the executive, finance and budget-holder flags off. So the branches for those roles look like **dead code**, to be proven by tracing each flag and with a test.
- Headers: `Header.tsx` (490 lines) for the main app, `DepartmentHeadHeader.tsx` (85 lines) for the Department Head.

### Plan: three small PRs

**PR 3d-1, legacy CSS fixes (visible, small).**

- Put the three `p`/`td`/`li`/`dd` weight rules in `@layer base`. Text without a weight class stays normal; text that asks for bold gets it.
- Scope the footer rule to the app footer (`main > footer`).
- The PR includes before/after crops of the most affected screens. The role screenshot test is re-baselined, with every changed screen listed.

**PR 3d-2, one sidebar (no visible change intended).**

- Trace every role flag in `Sidebar.tsx` and remove branches no role can reach, proven by a test that maps each role to its sidebar and flags.
- Make one `Sidebar` component with two looks, `workspace` (today's `Sidebar`) and `operations` (today's `OperationalSidebar`), sharing the nav item, group, collapse and footer parts. Use the Phase 2 primitives where they match exactly.
- Same items, order, icons, counts and collapse behaviour per role: extends the existing `sidebar`, `operationalSidebar` and `navigation` tests. Screens must match the 3d-1 screenshots; any pixel difference is listed and explained.

**PR 3d-3, Department Head in the shared shell.**

- Render the Department Head workspace inside `AppShell` (operations look) and make one `Topbar` from `Header` and `DepartmentHeadHeader`.
- Keep the Department Head addresses and features.
- Add `PageHeader` (eyebrow, title, subtitle, actions, back link) for use from Phase 4 on.
- The two headers differ today, so this PR shows its before/after screenshots and lists every visible difference for your approval before merging.

### Risks

- **The bold fix changes 36 screens.** All the changes are text the code already asked to be bold. The re-baselined screenshots show each one.
- **Sidebar consolidation touches every role's navigation.** The navigation tests and screenshot comparison cover every role and every sidebar page.
- **Department Head move:** that workspace has its own 4,153-line CSS file. Its look inside the shared shell is checked screen by screen.

### Questions before I start

1. **Bold fix:** fix only the `p`/`td`/`li`/`dd` rule, and leave the input/select rule as it is? **Recommended**, based on the before/after test.
2. **Footer fix:** scope the global footer rule to the app footer only (`main > footer`), so the 28 unintentionally faded footers become normal? **Recommended.**
3. **Dead code:** remove the `Sidebar.tsx` branches for roles that can never reach it, once a test proves it? **Recommended.**
4. **Three PRs (3d-1 CSS, 3d-2 sidebar, 3d-3 Department Head + top bar)?** **Recommended.**

### Answers (2026-11-18)

"Go with suggestions": all four recommendations accepted. Bold fix for `p`/`td`/`li`/`dd` only; footer rule scoped to the app footer; dead sidebar code removed once a test proves it; three PRs.

### PR 3d-1 results — legacy CSS fixes

**Changed**

- `src/styles/typography.css`: the two `p`/`td`/`li`/`dd` weight rules are now in `@layer base`, so a weight class on the element itself wins. The input/select/textarea rule stays unlayered on purpose.
- `src/styles.css`: the faded footer style (`mt-4`, grey 12px text, 65% opacity) now applies to `main > footer` only, the app's own footer, which `shell.css` hides anyway. It used to match all 49 `<footer>` elements.
- Workarounds for the old footer rule removed: `mt-0 opacity-100` in the design-system `ModalShell`, `!mt-0 !opacity-100` in `CreateRequisitionModal`. Their Vitest check is replaced by `tests/legacyCss.test.ts`, which fails if either rule comes back.

**Screens (roles e2e, 141 screenshots, compared with PR 3c-2)**

67 screens differ, and every difference is text the code already asked to be bold or footers that are no longer faded. Examples:

- table ID and amount columns (CFO purchase orders and approval queue, procurement contracts, deliveries and requisitions, Store Manager stock tables);
- setting names on every Settings page;
- figures in summary cards (procurement drafts);
- sidebar section labels (MAIN, MANAGE) and the brand name in the workspace sidebar (System Admin, General User, Supplier);
- table footers ("Showing 1–5 of 28…") at full strength instead of 65%.

No layout, spacing or colour changes beyond those.

**Checks:** lint (0 errors, 125 existing warnings), check:ui, check:boundaries, `npm test` (182), `test:ui` (151), build, roles e2e (50).

**Next:** PR 3d-2, one sidebar.

### PR 3d-2 results — one sidebar

**Changed**

- `src/components/layout/sidebar/` now holds the app's one `Sidebar`, with a `look` of `workspace` (System Admin, General User, Supplier) or `operations` (every other role, including the Department Head). The two looks share:
  - `SidebarFrame`: the small-screen backdrop and the panel;
  - `NavItem` and `NavGroupToggle`: one destination button and one fold-out heading;
  - `navGroups.ts`: pure rules for which items go in which group per role, what "Drafts" opens, and which item is current;
  - `SidebarCollapseControl` and `useSidebarCollapse` (moved here unchanged);
  - `types.ts`: one `SidebarProps`.
- The seven style flags (`executiveStyle`, `financeStyle`, `budgetHolderStyle`, `activeModuleStyle`, `procurementStyle`, `supplierStyle`, `storeManagerStyle`), `primaryGroupLabel`, `onOpenBudget` and `profileInitials` are replaced by a single `role` prop (the access profile id).
- Removed as unreachable (about 300 lines): the workspace sidebar's CFO, Finance, Budget Holder and Procurement Officer branches. Those roles have always used the operations look, which `AppShell` chose, and `AppShell` also forced the CFO, Finance and Budget Holder flags off before rendering the workspace look.
- `NavigationGroup` lists only the two groups still used (`administration`, `requests`).
- `src/components/layout/Sidebar.tsx` and `OperationalSidebar.tsx` are deleted. Import from `components/layout/sidebar/index.ts`.
- Six node tests wrote Vite caches into the project folder when `TEMP` was unset (Linux, CI). They now use the system temp folder.

**Small accessibility gains, no visual change:** workspace nav items now carry `aria-current="page"` like the operations ones; operations icons are `aria-hidden`; every nav button has `type="button"`.

**Proof of no visible change**

- A one-off comparison rendered the old and new sidebars for all 10 roles × every page they can open × light and dark (320 renders). The markup was identical apart from the three attributes above.
- The roles and addresses e2e (70 tests, 141 screenshots) match the 3d-1 screenshots pixel for pixel.
- New `tests/sidebarGroups.test.ts` (8 tests) pins which roles get which look and each role's groups.

**Not done here:** the CSS for the removed branches (`app-sidebar--executive`, `--finance`, `--budget-holder`, `--module-active`, `procurement-dashboard-navigation`, `executive-*`, `budget-holder-sidebar-profile`, about 170 rules across `styles.css`, `shell.css`, `uniformity.css` and `responsiveShell.css`) is now unused. It is removed in Phase 9 cleanup, with screenshots, because some selectors are shared with live rules. The fixed demo names passed as `profileName` for Finance, CFO and Budget Holder ("Suzan", "Amina N.", "Precious") only show when the signed-in user has no name. They are noted for Phase 9.

**Checks:** lint (0 errors, 125 existing warnings), check:ui, check:boundaries, `npm test` (190), `test:ui` (151), build, e2e roles + addresses (70).

**Next:** PR 3d-3, the Department Head in the shared shell, one top bar and `PageHeader`. It changes what you see, so its before/after screenshots come first.

### PR 3d-3 split (2026-11-19)

PR 3d-3 was larger than planned: 14 Department Head pages each built their own sidebar, top bar, phone menu and sidebar navigation. Answer: **split it in two.**

- **3d-3a:** one Department Head frame, no visible change.
- **3d-3b:** the Department Head inside the shared app shell, one top bar for every role, and `PageHeader`. This changes what you see, so screenshots come first.

### PR 3d-3a results — one Department Head frame

**Changed**

- New `components/layout/DepartmentHeadFrame.tsx` draws the sidebar, the top bar, the phone menu and `<main>`. It has three layouts:
  - `page`: most pages;
  - `full-height`: Profile, Help & Support;
  - `app`: My Drafts.

  Pages pass only their own settings (search box, extra class names).
- New `DepartmentHeadNavigationContext`: the workspace says once how a sidebar item opens. The rules:
  - Clicking the highlighted item does nothing.
  - Detail and sub-pages pass `onReselect`, so the item opens the list, as before.
  - Forms that leave for the list pass `onNavigate`.
- The 14 live pages use the frame. This removes the per-page sidebar and top-bar wiring, the phone-menu state, seven sidebar-to-callback translations, about 40 navigation props and the `useBudgetNavigation` hook.
- Dark mode: the frame always adds the `dark` class next to `theme-dark`. Seven pages used to leave it out. The dark screenshots are unchanged, so no screen depended on it yet.

**Behaviour fixes**

- The top bar's settings button opens Profile on every page. On item categorization, My Drafts, the new-request form, the requisition form and notifications it did nothing.
- On an approval's details page, Help & Support in the sidebar opened Purchase requests. It now opens Help & Support.

**Tests**

- `DepartmentHeadFrame.test.tsx` (6 tests): navigation, `onReselect`, page overrides, the settings button and the phone menu.
- New `e2e/departmentHead.spec.ts` (35 tests): all 14 Department Head addresses in light and dark theme, and the phone menu on seven, with a screenshot of each. The roles e2e only reached the sidebar pages.

**Proof of no visible change:** the page markup is identical before and after (checked on item categorization in the browser). The 141 role screenshots match 3d-2. The 35 new Department Head screenshots match the same pages before the change, apart from a one-pixel text shift on item categorization that comes and goes between runs on the same code.

**Found, not changed**

- `pages/CreatePurchaseRequestPage.tsx` (1,013 lines) and `pages/department-head/DepartmentHeadPurchaseOrdersPage.tsx` (255 lines) are not used anywhere. They still build their own frame, and they are the last users of `PurchaseRequestsHeader` and the `components/department-head/DepartmentHeadHeader.tsx` re-export. Delete them in Phase 9 unless someone is finishing them.
- The requisition form's top bar shows a search box that cannot be typed in (`searchValue=""`). It is kept as is for now and goes away with the shared top bar in 3d-3b.

**Checks:** lint (0 errors, 125 existing warnings), check:ui, check:boundaries, `npm test` (190), `test:ui` (157), build, e2e roles + addresses + errors + Department Head (111).

**Next:** PR 3d-3b. Before/after screenshots of the Department Head in the shared shell with the shared top bar come first, for approval.

### PR 3d-3b results — the Department Head in the shared shell

**Approved before building (2026-11-19):**

- The top bar always uses the shared workspace search. Pages that filter a list get their own search box.
- Use the shared icon order, notifications panel and sidebar spacing.
- Keep the Approvals scope note as page text.

**Changed**

- `DepartmentHeadFrame` draws the same app shell, sidebar look and top bar (`Header`) as every other role. The Department Head page styles (`purchase-screen`, `department-head-screen`, page classes, theme) move to the column beside the sidebar, so the pages keep their own look.
- `DepartmentHeadTopBarContext`: the workspace supplies the top bar's actions (open a page by name, open a request or approval, check out the cart). `AccessProvider` supplies the Department Head access profile.
- New page search boxes: technical specifications, budget details and profile settings. Purchase requests, budgets and Help & Support already had one.
- Removed:
  - the frame's `header` option, and every page's top-bar settings;
  - the unused top-bar search on Reports;
  - the notice on request details that only the old top bar set;
  - the `budgets.css` rules that laid out the old Department Head frame.
- `departmentHeadFrame.css` resets the remaining frame rules to one column.
- The Approvals scope note is a `div`, so the shell's "hide page footers" rule no longer hides it.

**What you see (approved from the before/after sheets)**

- Every Department Head page has the shared top bar and sidebar spacing.
- Overview uses the operations dashboard styling, and its dark-mode card icons now show.
- The Create requisition buttons sit directly under the form.
- The technical specifications footer ("Greenhill Schools · Procurement Management System") is hidden, as on every other role.
- No other role changed: the 141 role screenshots match 3d-3a, apart from Budget Holder budget pages changed by the separate budget work merged into `dev` the same night.

**Rebased onto `dev` after** "Show live item budgets and budget exception reviews". One conflict, in `DepartmentHeadBudgetDetailsPage.tsx`: both the new search box and `ItemBudgetsTable` are kept.

**Still to clean up (Phase 9):**

- `DepartmentHeadHeader`, `PurchaseRequestsHeader` and the `components/department-head/DepartmentHeadHeader.tsx` re-export are now used only by the two unused pages.
- Their `.department-head-header` styles.
- The old frame rules in `typography.css` and `responsiveShell.css`, which `departmentHeadFrame.css` overrides.

**Checks:** lint (0 errors, 125 existing warnings), check:ui, check:boundaries, `npm test` (190), `test:ui` (164), build, e2e roles + addresses + Department Head + errors + login (112).

**Phase 3 is complete.** Next: Phase 4, shared composites (status badges, money formatting, data table). The plan goes here for approval first.

## Phase 4 — shared building blocks (plan, for approval)

### What the code has today

- **Money:** 33 local money helpers in 63 files. They write amounts four ways:
  - `UGX 1,250,000`, the majority;
  - `USh 1,250,000`, from `Intl` currency style, in 15 files;
  - a bare `1,250,000`;
  - `UGX 1,250,000.00`.

  Missing amounts read `—`, "Not provided" or "Unavailable". The budget work merged on 19 Nov adds `formatBudgetDecimal`, which keeps cents exact on decimal strings from the API.
- **Dates:** 25 local date helpers, in at least ten different formats: `en-GB`, `en-UG`, `en-US` and the browser default, with and without time.
- **Statuses:** 19 files test `'SUBMITTED'` and friends. There are 19 separate status-colour maps, and requisitions alone have 4 label maps that disagree (`requestStatusLabel`, `RequestsPage`, `RequestDetailsPage`, `ProcurementRequisitionsPage`).
- **Tables:** 105 hand-built `<table>`s in 75 files. Each repeats the header row, empty row, loading row and pagination footer.
- **Page headers:** each page writes its own breadcrumb, title, subtitle and action buttons. `PageHeader` was planned in 3d-3b but not built.

### Plan: three PRs

**PR 4a, formatting (`src/lib/format/`)**

- `formatMoney(value, { missing })`. It takes a number or a decimal string, writes `UGX 1,250,000`, shows cents only when there are any (built on `formatBudgetDecimal`, so no rounding errors), and shows `—` when there is no amount.
- `formatDate` (`18 Nov 2026`), `formatDateTime` (`18 Nov 2026, 09:14`) and `formatRelative` (`3 hours ago`). All use the Kampala time zone.
- Replace every local helper, with unit tests. A ratchet check stops new `Intl.NumberFormat` / `toLocaleDateString` calls outside `lib/format`.
- **Visible:** the 15 `USh` places and the bare numbers become `UGX …`, and dates become one format. The PR lists every changed screen.

**PR 4b, statuses (`src/lib/status/` + `StatusBadge`)**

- One table per record type (requisition, purchase order, delivery, contract, payment, support ticket). Each backend status maps to a label and a tone (success / warning / danger / info / neutral). `StatusBadge` draws it with the design-system `Badge`.
- Replace the 19 colour maps and 4 requisition label maps.
- **Visible:** status pills use the design-system tones and one label per status. Any label that changes is listed for you.

**PR 4c, `PageHeader` and `DataTable` (`src/components/`)**

- `PageHeader`: breadcrumb, title, subtitle, actions and a back link.
- `DataTable`: columns, rows, loading / empty / error rows, optional sorting, and the "Showing 1–10 of 42" footer with pages. It uses `EmptyState`, `Spinner` and `Skeleton`.
- Pilot on three pages (CFO purchase orders, procurement contracts, the Department Head purchase requests table), with before/after screenshots.
- The other tables and headers move page by page in Phases 5–8, so each PR stays reviewable.

### Questions

1. **Money:** `UGX 1,250,000` everywhere (no `USh`), with cents only when the amount has them? **Recommended.**
2. **Missing values:** `—` in tables and cards, with the reason ("Budget unavailable" and so on) kept in the empty or error message? **Recommended.**
3. **Dates:** `18 Nov 2026` and `18 Nov 2026, 09:14`, Kampala time? **Recommended.**
4. **Scope:** move every money, date and status use now (4a, 4b), but tables and page headers only on three pilot pages (4c)? **Recommended.**

### Answers (2026-11-19)

"Go with suggestions":
1. `UGX 1,250,000`, cents only when present.
2. `—` for missing values.
3. `18 Nov 2026` / `18 Nov 2026, 09:14`, Kampala time.
4. Money, dates and statuses now; tables and page headers on three pilot pages.

### PR 4a results — money and date formatting

**Added: `src/lib/format/`** (13 tests)

| Function | Output |
| --- | --- |
| `formatMoney` | `UGX 1,250,000`; `UGX 1,250,000.50` with cents; `—` when missing; a `currency` option for supplier quotations |
| `formatAmount` | the number only, for columns labelled "(UGX)" |
| `formatMoneyCompact` | `UGX 1.3M`, for charts |
| `formatDate` | `18 Nov 2026` |
| `formatDateTime` | `18 Nov 2026, 09:14` |
| `formatTime` | `09:14` |
| `formatRelative` | `3 hours ago` |

- Money is built on `formatBudgetDecimal`, so decimal strings from the API stay exact.
- Dates use Kampala time, and a bare `YYYY-MM-DD` is read as that calendar day.
- Any formatter can be given its own text for a missing value (`missing`).

**Replaced:** about 60 file-local money and date formatters in 70 files. `utils/currency.ts`, `utils/dateFormatters.ts` and `utils/budgets/budgetFormatters.ts` are deleted.

**Visible changes** (in the screenshots, most screens have no data, so few amounts show):

- `USh …` becomes `UGX …`. This shows on procurement contracts and purchase orders, the Contract Officer overview and anywhere `Intl` currency style was used.
- Missing amounts show `—` instead of "Unavailable" (Department Head budgets), "UGX 0" (Budget Holder overview gauge) or "Not provided".
- Dates read `1 Dec 2025` instead of `01 Dec 2025`. Date-times share one format instead of the browser's own.

**Kept on purpose** (44 uses, now the baseline of a new enforced `check:ui` metric, `localFormatters`):

- month-only chart labels and calendars;
- `en-CA` date keys for date inputs;
- the Reports page's own time-zone setting;
- short "Due 18 Nov" labels;
- the Contract Officer chart axis;
- counts written with `toLocaleString()`.

**Checks:** lint (0 errors, 125 existing warnings), check:ui (baseline updated; it also locks in small hex, arbitrary-value and long-file improvements from teammates' work), check:boundaries, `npm test` (190), `test:ui` (177), build, e2e (112).

**Next:** PR 4b, statuses.

### PR 4b results — statuses

**Added**

- `src/lib/status/`: one label and one tone for each status. 4 tests.
  - Requisitions: `requisitionStatus`, and `requisitionDisplayStatus`, which also reads review tracking, so a rejected draft shows Rejected and one needing changes shows Returned for revision.
  - Purchase orders, contracts, Help & Support tickets and budget health.
  - An unknown value reads as plain words in the neutral tone.
- `components/status/StatusBadge`: draws a status with the design-system `Badge` (tone colour plus a dot). 1 test.

**Replaced**

- The four requisition label maps that disagreed.
- Ten hand-made colour maps or pills: requests list and details, procurement requisitions, the Department Head and Finance overviews, requester / Budget Holder / procurement dashboards, emergencies, CFO purchase orders, procurement contracts, Help & Support, and the Department Head budget badges.
- `FinanceStatusBadge` (35 uses) keeps its API but draws the same `Badge`. Its `finance-status-badge` styles are removed.

**Label changes** (requisitions; one name everywhere):

| Status | Before (varied by page) | Now |
| --- | --- | --- |
| `SUBMITTED` | Under review / In Progress / In approval / Pending / Submitted | Pending approval |
| `RETURNED`, `RETURNED_FOR_REVISION` | Returned / Returned for Revision | Returned for revision |
| `VERIFIED` | Delivered / Processed | Delivery verified |
| `RECEIVED` | Received (procurement list) | Received by procurement |
| `DISPUTED` | Delivery issue (procurement list) | Delivery issue reported |

Dashboards that showed the backend's own status text, or the raw code (the Department Head overview showed `SUBMITTED`), use the shared label. The Department Head status filter lists the same labels.

**Screens:** `4b-before-after.png` shows the CFO purchase orders, procurement contracts and Finance pages. The pills keep their colour family and gain the shared border and dot. Requisition badges only appear with data, and the screenshot test has none.

**Not changed:**

- Chart colours (`ProcurementOfficerDashboard` and `ProcurementDashboardDesign` hex lists).
- The Finance audit trail's text-based `toneFor`, which drives its own row styles.
- Bid evaluation's conflict-of-interest text colours.
- Status pills in `SingleSourceProcurementPage` (sourcing statuses) and `DepartmentHeadApprovalsPage`. These move with their pages in Phases 6–8.

**Checks:** lint (0 errors, 125 existing warnings), check:ui, check:boundaries, `npm test` (190), `test:ui` (182), build, e2e (112).

**Next:** PR 4c, `PageHeader` and `DataTable` on three pilot pages.

### PR 4c results — PageHeader and DataTable

**Added**

- `components/page/PageHeader`: breadcrumb, level-one title, description, actions and an optional back link. `DashboardPageLayout` draws its header with it, so the 39 pages that use that layout share it with no visible change. 2 tests.
- `components/data/DataTable`: a table in a card. It has:
  - an optional toolbar;
  - loading (skeleton rows), error (message and Try again) and empty (`EmptyState`) states;
  - optional row selection; the checkbox column only appears when there are rows;
  - a footer with a summary and numbered `Pagination`.

  Pages only describe their columns. 7 tests, including `pageWindow`.

**Pilots**

- CFO purchase orders, procurement contracts and the Department Head purchase requests table now use `DataTable`.
- `PurchaseRequestsPagination` is deleted.
- Procurement contracts now honestly says "Showing 5 of 5 contracts". It used to say "1–5 of 28", with page buttons that did nothing.
- The CFO and contracts pages were not reformatted as a whole. Only the table code changed, to keep the diff readable and the files under 400 lines.

**Found:** on CFO purchase orders, rows with a Sign PO button are slightly wider than the card, so their View link is cut off at the right edge. This was the same before this PR. It goes away when the page's actions are reworked in Phase 8.

**Screens:** `4c-before-after.png`.

**Now unused, for Phase 9:** the Department Head `department-head-requests-table`, `department-head-pagination` and `department-head-empty` styles.

**Checks:** lint (0 errors, 125 existing warnings), check:ui (baseline locks in 34 fewer hex colours and 31 fewer arbitrary values), check:boundaries, `npm test` (190), `test:ui` (191), build, e2e (112).

**Phase 4 is complete.** Next: Phase 5, the two dashboard templates. The plan goes here for approval first.

## Working mode from 2026-11-19: "go fast"

Asked for: all remaining phases, without lowering quality. From Phase 5 on:

- One PR per phase.
- I take the recommended option and record each decision here instead of asking first. I only stop for something hard to undo.
- Branches are stacked, so they can be merged in order.
- Each PR still carries before/after screenshots and the full set of checks.

## Phase 5 — dashboards

### Decisions

- Keep both templates and their own looks: workspace panels (System Admin, General User, Supplier) and role overview (every other role). Share the building blocks underneath instead of merging the layouts.
- Panels keep the `card` / `card-heading` class names, so each template's existing styling still applies. Only the markup and behaviour are shared.
- Chart colours: one palette (`--chart-purple/amber/coral/green/blue/lilac`). Near-duplicate shades are merged. The admin activity charts keep their own purple gradient, which is part of the workspace template's look.
- "View all" links and "New Request" buttons are brand purple instead of dark green.

### Results

**Added**

- `components/dashboard/`: `DashboardPanel`, `PanelLink` and `StatCard` (plain and tinted looks). 4 tests replace the old `ui/Card` tests.
- `lib/chart/colours` and the `--chart-*` tokens.
- `DataTable framed={false}`, for tables inside panels.

**Replaced**

- `components/ui/Card` (12 files) and `components/ui/MetricCard` are deleted.
- The `RoleDashboardLayout` inline metric card is now `StatCard`.
- The CFO and Budget Holder hand-built panels are `DashboardPanel`.
- Recent-records tables on the procurement, store manager, Department Head and Finance overviews are `DataTable`s.
- Chart hex values in six dashboard files now come from the shared palette.

**Also fixed:** the Department Head `.purchase-screen` button and field resets now sit in `@layer base`. Unlayered, they turned the design-system Button's text dark on purple. Department Head buttons that set their own colour or weight (Approvals history, Reports, the new-request form) now show it.

**Screens:** `5-dashboards-1.png` and `5-dashboards-2.png` show the CFO, Budget Holder, procurement, store manager, Department Head and Finance overviews.

- The panels are slightly tighter.
- Tables have the shared header row and right-aligned amounts.
- Empty and error states are the shared ones.
- View all and New Request are purple.
- The workspace-template screens are unchanged.

**Checks:** lint (0 errors, 125 existing warnings), check:ui (baseline locks in fewer hex colours and arbitrary values), check:boundaries, `npm test` (190), `test:ui` (191), build, e2e (112).

## Phase 6 — list pages

### Decisions

- **No router library.** The explicit address table from Phase 3b (`pagePaths.ts`) already gives every screen a deep link and working back/forward. Moving to react-router would touch every navigation call for no visible gain, so it stays as is.
- **Every primary list page uses `DataTable`.** That gives each list the same header row, right-aligned amounts, empty/error/loading states, footer summary and pagination.
- **Non-working controls are removed, not copied.** The select-all checkboxes on Finance Request Review, Procurement Requisitions and the finance view of Requests did nothing (no bulk actions exist), and Financial Coding had a pager that could not change page. They are gone. The supplier Contracts "View" button has no detail screen behind it yet, so it is shown disabled with a tooltip.
- **Short empty states.** An empty list with no next step now shows one muted line. The large icon-and-heading empty state is kept for lists that have a description or action to offer.
- **The hand-written table count is now enforced** by `check:ui` (48 files left). New list tables have to use `DataTable`. The tables that remain are detail views, dialogs and reports (Phase 8), plus the pages listed under "Left for later" below.

### Results

**Added**

- `DataTable` options:
  - `activeRow`: clickable rows for a list next to a detail panel. Click, Enter or Space opens the row, and the open row is highlighted.
  - `totals`: total lines under the rows, for example the department subtotals on Budget Holder › Allocated.
- `ProgressCell`: one bar-and-percentage cell. It replaces four hand-made bars (deliveries, allocation share, utilisation).
- `RequestListTable` (`components/Requests`): one requisition list shared by Requests (requester and finance views) and Emergencies. The requester view had seven headers over eight columns, so Status had no header. That is fixed.
- `lib/requisitions`:
  - `requisitionAmount`, `requisitionLinesTotal` and `requisitionEstimate`.
  - They replace six local copies of "what is this requisition worth" with the same rules: a line with no price means "price pending", and an empty string is not zero.
- Shared status tables in `lib/status`: `quotationStatus`, `supplierAwardStatus`, `supplierDeliveryStatus`, `supplierDocumentStatus`, `supplierPortalStatus`, plus "In Progress" for purchase orders.

**Converted to `DataTable`** (27 lists):

| Role | Lists |
| --- | --- |
| CFO | approval queue, verification reviews, financial periods |
| Finance | allocated budget, audit trail (with real pagination), request review, invoice verification |
| Budget Holder | allocated, committed, availability, pending approvals |
| Procurement | requisitions, deliveries, purchase order queue, sourcing drafts, supplier quotations, recent suppliers, supplier verification |
| Admin | archive & retention |
| Everyone | Requests, Emergencies, Drafts |
| Supplier | quotations, documents, contracts & awards, purchase orders, deliveries |

**Also fixed**

- The `uniformity.css` field padding no longer applies to design-system controls (`[data-ds]`). It was pushing SearchInput text under its search icon. A guard was added to `tests/legacyCss.test.ts`.
- The supplier pages' "selected" style now matches `[role="tab"][aria-selected]` only. It had painted the selected purchase-order row solid purple with unreadable text.
- `DataTable`'s scroll box is `relative`, so screen-reader-only header labels can't widen the page.
- The Procurement Requisitions "New Request" and "Export" buttons are design-system buttons. New Request was dark green and is now brand purple.

**Left for later**

- Phase 7 (forms): the Archive search box has the same icon-over-text problem. It is a hand-written input that existed before this phase and will be replaced with the shared field.
- Phase 8 (details and dialogs): Budget Holder › Purchase Orders is a demo screen with expandable rows and hard-coded data.
- Phase 9 (cleanup):
  - `UserList`, `ActivityTable` and `purchaseordertable` are not imported anywhere. They are candidates for deletion, and I'll ask before removing them.
  - The `bha-`, `bhav-`, `fab-`, `frr-`, `supplier-po-`, `supplier-quotations-` and `requests-table` table CSS is now unused and goes with the dead-CSS sweep.

**Screens:** `6-list-pages-1.png` and `6-list-pages-2.png` show Financial Coding, supplier Quotations, Contracts & Awards and Purchase Orders, Finance Request Review, Budget Holder Allocated, CFO Budget Oversight and Procurement Requisitions, before and after.

**Checks**

- lint: 0 errors, 125 existing warnings.
- `check:ui`: the baseline locks in 23 fewer files with tables, 48 fewer arbitrary values, 4 fewer inline styles, one fewer local formatter and two fewer files over 400 lines.
- `check:boundaries`.
- `npm test`: 191.
- `test:ui`: 205.
- build.
- e2e: 112.

## Phase 7 — forms

### Decisions

- **One way to check a form.** `lib/forms` holds the field rules (`required`, `email`, `phone`, `maxLength`, `positiveNumber`, `notBefore`) and `useForm`. Errors appear after the first submit and then update as the person types, and a failed submit moves focus to the first field with an error. Error messages sit under the field through `FormField`, which also sets `aria-invalid` and `aria-describedby`.
- **Swap the controls, keep the layouts.** Hand-styled Tailwind fields became the design-system `Input`, `Select`, `Textarea` and `SearchInput`, keeping only their layout classes (width, grid placement). Fields that are styled by legacy CSS classes were left alone. Swapping those now would mix two looks on one control, so they go with the Phase 9 CSS cleanup.
- **The login page keeps its own field styling.** It is a branded screen.
- **The raw field count is now enforced** by `check:ui` (568 left, down from 693).

### Results

**Added**

- `lib/forms`: the rules, `validate` and `useForm`, with 7 tests.

**Converted**

- **Search boxes:** 47 hand-built search boxes in 39 files are now `SearchInput`. Each has a clear button, Escape clears it, and it has a proper accessible name.
- **Other fields:** 125 Tailwind-styled selects, text fields and text areas in 40 files are now design-system controls. They cover filters on the CFO, Finance, Procurement, Supplier and Department Head pages, plus the user, delegation, contract, purchase-order, exception and support forms.
- **Supplier registration:** both the manual form and the invite form use `FormField` and `useForm`. The company name and email are required, and the email and phone are checked before anything is sent. Covered by 2 tests.
- **Archive & retention filters:** these are now `FormField`s. The search text no longer sits under its icon, and the status filter shows readable labels ("Approved" instead of "APPROVED").
- **Department Head profile:** it uses the shared email and phone rules instead of its own patterns.

**Screens:** `7-forms-1.png` and `7-forms-2.png` show Archive & retention, Requests, Department Head Reports, Budget availability, CFO Purchase orders and Help & Support, before and after.

- The fields share one height, border and focus ring.
- Search boxes have a clear button.
- Nothing else moved.

**Checks**

- lint: 0 errors, 125 existing warnings.
- `check:ui`: the baseline also locks in 24 fewer arbitrary values.
- `check:boundaries`.
- `npm test`: 191.
- `test:ui`: 214.
- build.
- e2e: 112.

## Phase 8 — details and dialogs

### Decisions

- **Dialogs use the design-system `Dialog` and `Drawer`** (native `<dialog>`). That gives the page blocking, a focus trap, Escape to close, and focus back on the button that opened it. Pages may still mount a dialog only while it is open (`{selected && <Dialog open …>}`), and `ModalShell` now returns focus in that case too.
- **Only plain Tailwind dialogs are converted.** Dialogs whose inner layout is drawn by legacy class names (the `frr-`, `supplier-`, `bho-` and `department-head-` dialogs, and a few one-off designs such as the "Requisition submitted" screen) keep their markup. Moving them now would break their scoped CSS, so they go with Phase 9.
- **Label/value details have one component.** `DetailList`, `DetailItem` and `DetailSection` (`components/detail`) replace four local `Detail` helpers and the inline `<dl>` maps. They use real `<dl>`/`<dt>`/`<dd>` markup, and a missing value shows a dash.
- **Tables can drop a column on narrower screens** (`hideBelow`), so the actions stay in view.

### Results

**Dialogs converted (14):**

| Role | Dialogs |
| --- | --- |
| CFO | approval-queue delegation, purchase-order details, budget-period info, verification review |
| Finance | audit record (now a `Drawer`), invoice decision (its form submits from the footer) |
| Procurement | delivery details |
| Supplier registration | invite |
| Admin | user management, archive record details |
| Department Head | Help & Support |
| Budget Holder | delegation form |

**Details:** the Finance audit drawer, invoice verification, Budget Holder exceptions, CFO purchase orders and verification reviews, supplier quotation details and supplier verification now use `DetailList`.

**Fixed:** the CFO Purchase orders "View" link was cut off on rows that also had "Sign PO". This had been open since Phase 5. The Updated column now shows from 2xl screens up and is still in the details dialog.

**Tests:**

- a dialog that is removed by the page still returns focus;
- `DetailList` and `DetailItem` semantics;
- `hideBelow`.

**Screens:** `8-details-dialogs.png` shows CFO Purchase orders before and after, and the details dialog.

**Checks**

- lint: 0 errors, 125 existing warnings.
- `check:ui`: dialog files tracked at 50.
- `check:boundaries`.
- `npm test`: 191.
- `test:ui`: 218.
- build.
- e2e: 112.

## Phase 9 — cleanup

### Decisions (approved 2026-11-19)

- **Five files nothing imported are deleted.** They are `pages/CreatePurchaseRequestPage`, `pages/department-head/DepartmentHeadPurchaseOrdersPage`, `components/users/UserList`, `components/activity/ActivityTable` and `components/purchaseorder/purchaseordertable`. Git history keeps them.
- **Demo names are gone from real screens.**
  - The shell showed "Suzan", "Amina N." and "Precious" for Finance, CFO and Budget Holder instead of the signed-in user's name. It now always shows the profile name.
  - The Department Head profile sample delegate is now "Demo Delegate".
  - Test fixtures keep their names.
- **CSS is removed only when it cannot match anything.** `scripts/codemods/prune-dead-css.mjs` drops a selector when it needs a class that no source file mentions.
  - Classes inside `:is()`, `:where()`, `:not()` and `:has()` don't decide, because a live class can sit next to a dead one there.
  - Classes built as `prefix-${…}` count as used.
  - Third-party `recharts-*` classes are kept.
  - Single-word classes are never treated as dead.

### Results

- **Five stylesheets imported nowhere are deleted:** the old Department Head sidebar, dashboard, overview and charts styles, and the Department Head purchase-orders styles.
- **1,216 dead rules and 1,479 dead selectors are removed.** That takes CSS from 23,495 to 17,216 lines (-27%) and distinct hex colours from 1,318 to 851. It covers the `bha-`, `bhav-`, `fab-`, `frr-`, `requests-table`, `supplier-po-` and `supplier-quotations-` table styles left over from Phase 6, the old sidebar flag classes, and the old Department Head frame rules.
- **Visual check:** 176 screenshots were compared with Phase 8.
  - 171 are identical (largest pixel difference 6/255, which is font anti-aliasing).
  - The Department Head profile switches now show the white knob their markup asks for; a removed dark-theme rule had been greying it.
  - The Department Head new-request and item-categorization screens differ by a few pixels in table header shading.
- A first pass that also looked inside `:is()` lists changed the sidebars. It was caught by the screenshot comparison and redone with the rule above.

**Left as they are:**

- Dialogs whose inner layout is drawn by legacy class names (about 35). Their CSS is live, so they need a design pass rather than a mechanical swap.
- Fields styled by legacy class names (545 raw controls). The `check:ui` ratchet keeps both from growing.

**Checks**

- lint: 0 errors, 125 existing warnings.
- `check:ui`: the baseline locks in the CSS reduction.
- `check:boundaries`.
- `npm test`: 191.
- `test:ui`: 218.
- build.
- e2e: 112.

## Where the refactor ends

All nine phases are done. Every phase PR is stacked on the one before. Merge them into `dev` in order: 5, 6, 7, 8, 9.
