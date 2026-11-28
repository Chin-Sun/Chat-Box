// Responsibility: file-size gate. >400 lines warns, >1000 fails (project rule, 04-code-organization).
// Usage: node check-file-lines.mjs <dir>... Exit 0 ok, 1 hard limit exceeded, 2 bad arguments.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { walk } from './lib/src-files.mjs';

const TARGET_LINES = 400;
const HARD_LINES = 1000;
const dirs = process.argv.slice(2).map((d) => resolve(d));
if (dirs.length === 0 || dirs.some((d) => !existsSync(d))) {
  console.error('usage: check-file-lines.mjs <dir>...');
  process.exit(2);
}

let failed = false;
for (const file of dirs.flatMap(walk)) {
  const lines = readFileSync(file, 'utf8').split('\n').length;
  if (lines > HARD_LINES) {
    console.error(`FAIL ${file}: ${lines} lines (hard limit ${HARD_LINES})`);
    failed = true;
  } else if (lines > TARGET_LINES) {
    console.warn(`WARN ${file}: ${lines} lines (target ${TARGET_LINES}); plan a split by capability`);
  }
}
if (failed) process.exit(1);
console.log('file-lines check ok');
