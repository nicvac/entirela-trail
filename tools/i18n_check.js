// Checks the language files against the code.
// Lists, for every languages/<code>.json, the keys missing (shown in English) and the keys no longer used.
// Usage: node tools/i18n_check.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const code = ['app.js', 'steps.js', 'review.js', 'ui.js', 'diagram.js', 'store.js', 'model.js']
  .map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
const used = new Set([...code.matchAll(/\bt\('([a-zA-Z0-9_.-]+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.')));
// keys built at run time
const STEPS = ['INTRO', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'LINTRO', 'L1', 'L6', 'L7', 'L2', 'L3', 'L4', 'L5', 'END'];
STEPS.forEach((s) => ['title', 'short', 'task'].forEach((k) => used.add(`step.${s}.${k}`)));
// the TIPs, help lines and titles of the logical steps are named in arrays and fields of the step definitions
[...code.matchAll(/'(l[1-7]\.(?:tip\d|help|decTitle))'/g)].forEach((m) => used.add(m[1]));
['conceptual', 'logical'].forEach((g) => used.add('group.' + g));
['entity', 'relationship', 'attribute', 'derived'].forEach((k) => used.add('kind.' + k));
['solid', 'dashed', 'wavy', 'double', 'dotted'].forEach((k) => used.add('style.' + k));
['children-into-parent', 'parent-into-children', 'merge', 'split'].forEach((k) => used.add('strategy.' + k));
['none', 'many', 'nullable', 'long'].forEach((k) => used.add('pk.' + k));
[...code.matchAll(/S\('(s[0-9_]+)\.jpg'\)/g)].forEach((m) => used.add('slide.' + m[1]));
let problems = 0;
for (const f of fs.readdirSync(path.join(root, 'languages')).filter((x) => x.endsWith('.json')).sort()) {
  const p = JSON.parse(fs.readFileSync(path.join(root, 'languages', f), 'utf8'));
  const keys = new Set(Object.keys(p.strings));
  const missing = [...used].filter((k) => !keys.has(k)).sort();
  const unused = [...keys].filter((k) => !used.has(k)).sort();
  console.log(`${f} (${p.name}): ${keys.size} strings, ${missing.length} missing, ${unused.length} unused`);
  if (missing.length) console.log('  missing: ' + missing.join(', '));
  if (unused.length) console.log('  unused:  ' + unused.join(', '));
  if (p.code === 'en') problems += missing.length;
}
process.exit(problems ? 1 : 0);
