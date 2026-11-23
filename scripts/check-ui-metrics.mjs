#!/usr/bin/env node
/**
 * UI metrics ratchet.
 *
 * Counts styling patterns that the UI refactor is removing (raw hex colours, one-off
 * spacing values, Tailwind arbitrary values, inline styles, oversized files) and compares
 * them with docs/refactor/ui-metrics-baseline.json.
 *
 * - An enforced metric that rises above its baseline is a failure (a warning before the
 *   baseline's `enforceFrom` date).
 * - Tracked metrics are reported but never fail the check.
 * - When counts fall, run `npm run check:ui -- --update` and commit the new baseline so
 *   the improvement is locked in.
 *
 * Usage: node scripts/check-ui-metrics.mjs [--update] [--json] [--strict]
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const srcDir = join(root, 'src');
const baselinePath = join(root, 'docs', 'refactor', 'ui-metrics-baseline.json');
const args = new Set(process.argv.slice(2));

/** Files allowed to define raw colour values (the token source). */
const TOKEN_FILES = new Set(['src/design-system/tokens.css']);
const LARGE_FILE_LINES = 400;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(srcDir).map((full) => ({
  path: relative(root, full).split(sep).join('/'),
  text: readFileSync(full, 'utf8'),
}));

const isTestOrStory = (p) => /\.(test|spec|stories)\.[jt]sx?$/.test(p);
const css = files.filter((f) => f.path.endsWith('.css') && !TOKEN_FILES.has(f.path));
const tsx = files.filter((f) => f.path.endsWith('.tsx') && !isTestOrStory(f.path));
const ts = files.filter((f) => f.path.endsWith('.ts') && !isTestOrStory(f.path));
const code = [...tsx, ...ts];

const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const matches = (text, re) => text.match(re) ?? [];
const count = (list, re) => list.reduce((n, f) => n + matches(f.text, re).length, 0);
const filesMatching = (list, re) => list.filter((f) => re.test(f.text)).length;
const lineCount = (text) => (text.match(/\n/g) ?? []).length;

const distinctHexCss = new Set(
  css.flatMap((f) => matches(f.text, HEX).map((h) => h.toLowerCase())),
);
const spacingPx = new Set(
  css.flatMap((f) =>
    matches(f.text, /(?:padding|margin|gap)[a-z-]*:\s*[^;}]+/g).flatMap((decl) =>
      matches(decl, /[0-9.]+px/g),
    ),
  ),
);

const metrics = {
  enforced: {
    hexColorsDistinctInCss: {
      label: 'Distinct hex colours in CSS',
      value: distinctHexCss.size,
    },
    hexColorOccurrences: {
      label: 'Hex colour occurrences (CSS + TS + TSX)',
      value: count([...css, ...code], HEX),
    },
    spacingPxValuesDistinct: {
      label: 'Distinct px values in padding/margin/gap (CSS)',
      value: spacingPx.size,
    },
    tailwindArbitraryValues: {
      label: 'Tailwind arbitrary values in TSX (x-[...])',
      value: count(tsx, /\b[a-z0-9:-]+-\[[^\]]+\]/g),
    },
    inlineStyleBlocks: {
      label: 'Inline style={{}} blocks in TSX',
      value: count(tsx, /style=\{\{/g),
    },
    localFormatters: {
      label: 'Money/date formatting outside src/lib/format (Intl, toLocale…String)',
      value: count(
        code.filter((f) => !f.path.startsWith('src/lib/format/') && !f.path.startsWith('src/design-system/')),
        /Intl\.(?:NumberFormat|DateTimeFormat)\(|\.toLocale(?:Date|Time)String\(|style: 'currency'/g,
      ),
    },
    // Phase 6: list tables use components/data/DataTable; new hand-written tables fail the check.
    filesWithTables: {
      label: 'Files with hand-written <table>',
      value: filesMatching(tsx, /<table/),
    },
    // Phase 7: fields use the design-system Input, Select, Textarea and SearchInput.
    rawFormControls: {
      label: 'Raw <input>/<select>/<textarea> outside the design system',
      value: count(
        tsx.filter((f) => !f.path.startsWith('src/design-system/')),
        /<(?:input|select|textarea)\b/g,
      ),
    },
    filesOver400Lines: {
      label: `TS/TSX files over ${LARGE_FILE_LINES} lines`,
      value: code.filter((f) => lineCount(f.text) > LARGE_FILE_LINES).length,
    },
  },
  tracked: {
    filesWithDialogs: {
      label: 'Files with dialog/modal code',
      value: filesMatching(tsx, /role="dialog"|Modal|Dialog/),
    },
    filesWithPagination: {
      label: 'Files with pagination code',
      value: filesMatching(tsx, /Pagination|pagination/),
    },
    cssFiles: { label: 'CSS files', value: css.length },
    cssLines: { label: 'CSS lines', value: css.reduce((n, f) => n + lineCount(f.text), 0) },
  },
};

const flatten = (group) => Object.fromEntries(Object.entries(group).map(([k, m]) => [k, m.value]));
const current = { enforced: flatten(metrics.enforced), tracked: flatten(metrics.tracked) };

if (args.has('--json')) {
  console.log(JSON.stringify(current, null, 2));
  process.exit(0);
}

const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;

if (args.has('--update') || !baseline) {
  const next = {
    enforceFrom: baseline?.enforceFrom ?? null,
    updated: new Date().toISOString().slice(0, 10),
    ...current,
  };
  writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`UI metrics baseline written to ${relative(root, baselinePath)}`);
  if (baseline) {
    const rose = Object.keys(current.enforced).filter(
      (k) => current.enforced[k] > (baseline.enforced?.[k] ?? Infinity),
    );
    if (rose.length) console.log(`Warning: the baseline was raised for: ${rose.join(', ')}`);
  }
  process.exit(0);
}

const today = new Date().toISOString().slice(0, 10);
const strict =
  args.has('--strict') ||
  process.env.UI_METRICS_STRICT === '1' ||
  !baseline.enforceFrom ||
  today >= baseline.enforceFrom;

const rows = [];
const failures = [];
const improved = [];
for (const [group, entries] of Object.entries(metrics)) {
  for (const [key, { label, value }] of Object.entries(entries)) {
    const base = baseline[group]?.[key];
    const delta = base === undefined ? 0 : value - base;
    let state = 'same';
    if (delta < 0) state = 'better';
    if (delta > 0) state = group === 'enforced' ? 'WORSE' : 'up';
    if (delta > 0 && group === 'enforced')
      failures.push(`${label}: ${base} -> ${value} (+${delta})`);
    if (delta < 0 && group === 'enforced') improved.push(key);
    rows.push({
      group,
      label,
      baseline: base ?? '-',
      current: value,
      change: delta > 0 ? `+${delta}` : `${delta}`,
      state,
    });
  }
}
console.table(rows);

if (failures.length) {
  const heading = strict ? 'UI metrics check FAILED' : 'UI metrics check: warning only until';
  console.error(strict ? `\n${heading}:` : `\n${heading} ${baseline.enforceFrom}:`);
  for (const line of failures) console.error(`  - ${line}`);
  console.error(
    '\nUse design tokens and shared components instead of raw colours, one-off px values,\n' +
      'arbitrary Tailwind values or inline styles. See docs/refactor/PROGRESS.md.',
  );
  if (strict) process.exit(1);
}
if (improved.length) {
  console.log(
    `\nImproved: ${improved.join(', ')}. Run "npm run check:ui -- --update" and commit the baseline to lock it in.`,
  );
}
if (!failures.length) console.log('\nUI metrics check passed.');
