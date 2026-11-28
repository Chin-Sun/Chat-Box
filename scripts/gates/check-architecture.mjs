// Responsibility: enforce layer dependency direction and I/O isolation in apps/web/src.
// Not responsible: line counts (check-file-lines.mjs) or tests.
// Usage: node check-architecture.mjs <srcRoot>. Exit 0 clean, 1 violations, 2 bad arguments.
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { importsOf, walk } from './lib/src-files.mjs';

const srcRoot = process.argv[2] ? resolve(process.argv[2]) : null;
if (!srcRoot || !existsSync(srcRoot)) {
  console.error('usage: check-architecture.mjs <srcRoot>');
  process.exit(2);
}

// layer -> src-relative prefixes it may import (itself is always allowed)
const ALLOWED = {
  contracts: [],
  ports: ['contracts'],
  domain: ['contracts', 'ports'],
  adapters: ['contracts', 'ports'],
  'ui/design-system': [],
  'ui/chat': ['contracts', 'ui/design-system'],
  pages: ['contracts', 'ui'],
  app: ['contracts', 'ports', 'domain', 'adapters', 'pages', 'ui'],
};
const LAYERS = Object.keys(ALLOWED).sort((a, b) => b.length - a.length);
const layerOf = (rel) => LAYERS.find((l) => rel === l || rel.startsWith(`${l}/`)) ?? null;

// Third-party packages that may only appear in one place.
const PACKAGE_OWNERS = { 'react-markdown': 'ui/design-system', 'remark-gfm': 'ui/design-system' };
// Browser I/O may only appear in adapters and the composition root.
const IO_PATTERN = /\bfetch\s*\(|\b(?:localStorage|sessionStorage|XMLHttpRequest|WebSocket|EventSource)\b/;
const IO_ALLOWED = (rel) => rel.startsWith('adapters/') || rel === 'app/compose.ts';
const DYNAMIC = /\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML/;

const problems = [];
for (const file of walk(srcRoot)) {
  const rel = relative(srcRoot, file).split('\\').join('/');
  if (rel === 'main.tsx' || rel.endsWith('.css')) continue;
  const layer = layerOf(rel);
  if (layer === null) {
    problems.push(`${rel}: file is not in any known layer`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  if (!IO_ALLOWED(rel) && IO_PATTERN.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))) {
    problems.push(`${rel}: direct browser I/O outside adapters/ or app/compose.ts`);
  }
  if (DYNAMIC.test(text)) problems.push(`${rel}: dynamic code or raw HTML injection`);

  for (const { spec, target } of importsOf(file, srcRoot)) {
    if (target === null) {
      const owner = PACKAGE_OWNERS[spec];
      if (owner && layer !== owner) problems.push(`${rel}: package "${spec}" is only allowed in ${owner}`);
      continue;
    }
    const targetLayer = layerOf(target);
    if (targetLayer === null) continue; // e.g. css or main
    if (targetLayer === layer) {
      if (layer === 'adapters' && rel.split('/')[1] !== target.split('/')[1]) {
        problems.push(`${rel}: adapter imports a sibling adapter (${spec})`);
      }
      continue;
    }
    const ok = ALLOWED[layer].some((p) => targetLayer === p || targetLayer.startsWith(`${p}/`));
    if (!ok) problems.push(`${rel}: layer "${layer}" must not import "${targetLayer}" (${spec})`);
  }
}

if (problems.length > 0) {
  console.error(`architecture check FAILED (${problems.length}):`);
  problems.forEach((p) => console.error(`  - ${p}`));
  process.exit(1);
}
console.log('architecture check ok');
