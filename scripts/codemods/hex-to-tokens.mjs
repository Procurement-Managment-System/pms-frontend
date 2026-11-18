#!/usr/bin/env node
/**
 * Replaces raw hex colours that EXACTLY equal a design token value with that token.
 *
 * - CSS files: `#704cf3` -> `var(--color-brand-500)`.
 * - Tailwind classes (TSX and CSS @apply): `bg-[#704cf3]` -> `bg-brand-500`,
 *   `text-[#222a40]` -> `text-(color:--gh-light-content)`. Variants and opacity are kept
 *   (`hover:bg-[#704cf3]/10` -> `hover:bg-brand-500/10`).
 * - Only fixed tokens are used, never theme-switching ones (--content, --surface …), so a colour
 *   that was fixed stays fixed in both themes: the result renders exactly as before.
 * - Colours that are only close to a token, 8-digit hex values with alpha, hex inside JS strings
 *   and src/design-system/tokens.css itself are left alone.
 *
 * Safe to run more than once. Re-run it on your branch after pulling dev instead of hand-merging.
 *
 * Usage: node scripts/codemods/hex-to-tokens.mjs [--check]
 *   --check  report what would change without writing (exits 1 if anything would change)
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const check = process.argv.includes('--check');

/** Exact value -> { cssVar, utility } where utility is the Tailwind colour name. */
const TOKENS = {
  '#efeaff': 'brand-50',
  '#e2dbff': 'brand-100',
  '#cbc2ff': 'brand-200',
  '#afa9ff': 'brand-300',
  '#8980ff': 'brand-400',
  '#704cf3': 'brand-500',
  '#603de6': 'brand-600',
  '#4b2ac7': 'brand-700',
  '#3a1fa0': 'brand-800',
  '#26156b': 'brand-900',
  // Fixed palette values (same colour in both themes, exactly as the literal was).
  '#f2f4fa': '--gh-light-surface',
  '#edf2f8': '--gh-light-shell',
  '#edf0f8': '--gh-light-table',
  '#222a40': '--gh-light-content',
  '#616b82': '--gh-light-muted',
  '#737e94': '--gh-light-subtle',
  '#dce1ec': '--gh-light-border',
  '#1d2132': '--gh-dark-topbar',
  '#32374e': '--gh-dark-sidebar',
  '#252a41': '--gh-dark-card',
  '#f1f3f8': '--gh-dark-primary',
  '#aab2c5': '--gh-dark-secondary',
  '#7f8aa3': '--gh-dark-muted',
  '#3a4058': '--gh-dark-border',
};

const cssVarFor = (token) => (token.startsWith('--') ? `var(${token})` : `var(--color-${token})`);
const utilityFor = (prefix, token) =>
  token.startsWith('--') ? `${prefix}-(color:${token})` : `${prefix}-${token}`;

const SKIP = new Set(['src/design-system/tokens.css']);
const HEX_LIST = Object.keys(TOKENS)
  .map((h) => h.slice(1))
  .join('|');
// A Tailwind arbitrary colour class: <prefix>-[#hex] where prefix is a colour utility.
const ARBITRARY = new RegExp(
  String.raw`\b(bg|text|border(?:-[trblxyse])?|outline|ring|ring-offset|divide|fill|stroke|from|via|to|accent|caret|decoration|placeholder|shadow)-\[#(${HEX_LIST})\](?![0-9a-fA-F])`,
  'gi',
);
// A bare hex value in CSS, not part of a longer (alpha) hex and not inside a Tailwind [ ].
const BARE_HEX = new RegExp(String.raw`(?<![\w\[-])#(${HEX_LIST})(?![0-9a-zA-Z_\]-])`, 'gi');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(css|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

let changedFiles = 0;
let replacements = 0;
for (const file of walk(join(root, 'src'))) {
  const path = relative(root, file).split(sep).join('/');
  if (SKIP.has(path)) continue;
  const before = readFileSync(file, 'utf8');
  let count = 0;
  let after = before.replace(ARBITRARY, (_, prefix, hex) => {
    count += 1;
    return utilityFor(prefix, TOKENS[`#${hex.toLowerCase()}`]);
  });
  if (path.endsWith('.css')) {
    after = after.replace(BARE_HEX, (_, hex) => {
      count += 1;
      return cssVarFor(TOKENS[`#${hex.toLowerCase()}`]);
    });
  }
  if (count) {
    changedFiles += 1;
    replacements += count;
    console.log(`${check ? 'would change' : 'changed'} ${path}: ${count}`);
    if (!check) writeFileSync(file, after);
  }
}
console.log(
  `\n${check ? 'Would replace' : 'Replaced'} ${replacements} value(s) in ${changedFiles} file(s).`,
);
if (check && replacements) process.exit(1);
