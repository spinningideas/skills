#!/usr/bin/env node
// features_to_tasks.mjs <features.md>
// Parses a features-extract catalog and emits a migration-plan skeleton:
// a classification table plus task stubs per feature with dependency hints
// harvested from each entry's "Usage / dependencies" references.
// Pipe output into the plan document, then fill dispositions, mappings,
// contracts, and acceptance criteria from source inspection.
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('usage: node features_to_tasks.mjs <features.md>'); process.exit(1); }
const text = readFileSync(file, 'utf8');

// Split into per-entry blocks
const blocks = text.split(/(?=^### F-)/m).filter((b) => /^### F-/.test(b));
const features = blocks.map((b) => {
  const id = b.match(/^### (F-[A-Z0-9-]+)/)[1];
  const name = (b.match(/^### F-[A-Z0-9-]+\s*—\s*(.+)$/m) || [, ''])[1].trim();
  // dependency hint: F-refs appearing after "depends on" or in deps prose
  const depRefs = new Set();
  const depPara = (b.match(/\*\*Usage \/ dependencies\.\*\*([\s\S]*?)(\n\n|\n\*\*|$)/) || [])[1] || '';
  const depClause = depPara.replace(/^[^]*?[Dd]epends on/, '');
  for (const m of depClause.matchAll(/F-[A-Z0-9]+(?:-[A-Z0-9]+)*/g)) {
    if (m[0] !== id && m[0].length > id.split('-')[0].length + 1) depRefs.add(m[0]);
  }
  return { id, name, deps: [...depRefs] };
});
if (!features.length) { console.error('no ### F-* entries found'); process.exit(1); }

const groups = new Map();
for (const f of features) {
  const prefix = f.id.split('-').slice(0, 2).join('-');
  if (!groups.has(prefix)) groups.set(prefix, []);
  groups.get(prefix).push(f);
}

console.log('## Feature classification\n');
console.log('| Feature ID | Name | Disposition | Target mapping | Notes |');
console.log('|---|---|---|---|---|');
for (const f of features) console.log(`| \`${f.id}\` | ${f.name} | TODO | | |`);
console.log('\n## Tasks\n');
let n = 0;
for (const [prefix, fs] of groups) {
  console.log(`### Phase: ${prefix}\n`);
  for (const f of fs) {
    const hint = f.deps.length ? f.deps.map((d) => `T-${d.slice(2)}`).join(', ') : 'none identified';
    console.log(`#### Task T-${f.id.slice(2)}: Migrate ${f.name}`);
    console.log('**Status: TODO**\n');
    console.log(`**Feature:** ${f.id}   **Depends on:** ${hint}`);
    console.log('**Source refs:** TBD');
    console.log('**Acceptance criteria / done evidence:** TBD\n');
    console.log('**Implementation Details:** TBD\n');
    console.log('**Files Affected:** TBD\n');
    n++;
  }
}
console.error(`${features.length} features, ${n} task stubs (dependency hints derived from entry prose — verify against source)`);
