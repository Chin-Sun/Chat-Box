// Responsibility: prove the guards can fail. Builds bad fixtures in a temp dir and expects
// non-zero exits; a clean fixture must exit 0. Never touches tracked files.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const run = (script, ...args) => spawnSync('node', [join(here, script), ...args], { encoding: 'utf8' }).status;

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'gate-selftest-'));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), body);
  }
  return root;
}

const cases = [
  ['clean tree passes', 'check-architecture.mjs', { 'contracts/a.ts': 'export const a = 1;', 'domain/b.ts': "import { a } from '../contracts/a';" }, 0],
  ['domain -> adapters fails', 'check-architecture.mjs', { 'adapters/x/a.ts': '', 'domain/b.ts': "import '../adapters/x/a';" }, 1],
  ['ui -> domain fails', 'check-architecture.mjs', { 'domain/d.ts': '', 'ui/chat/c.tsx': "import '../../domain/d';" }, 1],
  ['fetch in ui fails', 'check-architecture.mjs', { 'ui/chat/c.tsx': "fetch('/x');" }, 1],
  ['markdown lib outside design-system fails', 'check-architecture.mjs', { 'ui/chat/c.tsx': "import M from 'react-markdown';" }, 1],
  ['sibling adapter import fails', 'check-architecture.mjs', { 'adapters/a/x.ts': '', 'adapters/b/y.ts': "import '../a/x';" }, 1],
  ['unknown layer fails', 'check-architecture.mjs', { 'misc/z.ts': '' }, 1],
  ['1001-line file fails', 'check-file-lines.mjs', { 'big.ts': 'x\n'.repeat(1001) }, 1],
  ['small file passes', 'check-file-lines.mjs', { 'small.ts': 'x\n' }, 0],
];

let bad = 0;
for (const [name, script, files, expected] of cases) {
  const root = fixture(files);
  const code = run(script, root);
  rmSync(root, { recursive: true, force: true });
  const pass = code === expected;
  if (!pass) bad += 1;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} (exit ${code}, expected ${expected})`);
}
if (bad > 0) process.exit(1);
console.log('gate selftest ok');
