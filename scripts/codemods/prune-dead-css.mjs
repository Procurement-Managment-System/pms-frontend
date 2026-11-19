// One-off (Phase 9): drop CSS selectors that need a class no source file uses.
// Usage: node scripts/codemods/prune-dead-css.mjs dead.json   (dead.json: { "file.css": ["class", ...] })
import fs from 'node:fs';
import postcss from 'postcss';

const dead = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let removedRules = 0;
let removedSelectors = 0;
for (const [file, classes] of Object.entries(dead)) {
  const set = new Set(classes);
  // Only classes outside :is() / :where() / :not() / :has() decide: inside those lists a dead
  // class can sit next to a live one. Third-party classes (recharts-*) are always kept.
  const stripFunctions = (selector) => {
    let out = selector;
    let previous;
    do {
      previous = out;
      out = out.replace(/:(?:is|where|not|has)\([^()]*\)/g, '');
    } while (out !== previous);
    return out;
  };
  const needsDead = (selector) =>
    [...stripFunctions(selector).matchAll(/\.(-?[A-Za-z_][A-Za-z0-9_-]*)/g)].some(
      ([, name]) => set.has(name) && !name.startsWith('recharts-'),
    );
  const root = postcss.parse(fs.readFileSync(file, 'utf8'), { from: file });
  root.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
    const keep = rule.selectors.filter((selector) => !needsDead(selector));
    if (keep.length === rule.selectors.length) return;
    removedSelectors += rule.selectors.length - keep.length;
    if (keep.length) rule.selectors = keep;
    else {
      rule.remove();
      removedRules += 1;
    }
  });
  root.walkAtRules((at) => {
    if (
      ['media', 'supports', 'layer', 'container'].includes(at.name) &&
      at.nodes &&
      at.nodes.length === 0
    )
      at.remove();
  });
  fs.writeFileSync(file, root.toString());
}
console.log(`removed ${removedRules} rules and ${removedSelectors} selectors`);
