#!/usr/bin/env node
/**
 * Import boundary check.
 *
 * Layers, from lowest to highest:
 *   design-system  <-  lib  <-  components  <-  features  <-  app / pages
 *
 * Rules:
 *   1. src/design-system may not import components, features, pages, app or api.
 *   2. src/lib may not import components, features, pages or app.
 *   3. src/components may not import features, pages or app.
 *   4. A feature (src/features/<name>) may not import another feature.
 *
 * Warning only by default. Pass --strict (or set BOUNDARIES_STRICT=1) to fail on violations.
 * The refactor plan switches this to --strict in Phase 3.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const srcDir = join(root, 'src');
const strict = process.argv.includes('--strict') || process.env.BOUNDARIES_STRICT === '1';

const FORBIDDEN = {
  'design-system': ['components', 'features', 'pages', 'app', 'api'],
  lib: ['components', 'features', 'pages', 'app'],
  components: ['features', 'pages', 'app'],
};

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(tsx?|jsx?|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const toSrcPath = (full) => relative(srcDir, full).split(sep).join('/');
const IMPORT =
  /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

const violations = [];
for (const file of existsSync(srcDir) ? walk(srcDir) : []) {
  const from = toSrcPath(file);
  const [fromLayer, fromFeature] = from.split('/');
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(IMPORT)) {
    const spec = match[1] ?? match[2];
    if (!spec.startsWith('.')) continue;
    const target = toSrcPath(resolve(dirname(file), spec));
    if (target.startsWith('..')) continue;
    const [toLayer, toFeature] = target.split('/');
    let rule = null;
    if (FORBIDDEN[fromLayer]?.includes(toLayer)) rule = `${fromLayer} must not import ${toLayer}`;
    else if (fromLayer === 'features' && toLayer === 'features' && fromFeature !== toFeature)
      rule = 'features must not import other features';
    if (rule) violations.push({ file: `src/${from}`, imports: spec, rule });
  }
}

if (!violations.length) {
  console.log('Import boundaries check passed.');
  process.exit(0);
}

const label = strict ? 'Import boundaries check FAILED' : 'Import boundaries (warning only)';
console[strict ? 'error' : 'warn'](`${label}: ${violations.length} violation(s)`);
for (const v of violations)
  console[strict ? 'error' : 'warn'](`  - ${v.file} -> ${v.imports} (${v.rule})`);
console[strict ? 'error' : 'warn'](
  '\nMove shared code down a layer (into components/, lib/ or design-system/) instead of importing upwards.',
);
process.exit(strict ? 1 : 0);
