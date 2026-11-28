// Responsibility: list source files and read their relative imports. Not responsible: judging them.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';

export function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|css)$/.test(name)) out.push(full);
  }
  return out;
}

/** Returns bare specifiers and resolved relative targets (relative to srcRoot, posix style). */
export function importsOf(file, srcRoot) {
  const text = readFileSync(file, 'utf8');
  const specs = [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  return specs.map((spec) =>
    spec.startsWith('.')
      ? { spec, target: relative(srcRoot, resolve(dirname(file), spec)).split('\\').join('/') }
      : { spec, target: null },
  );
}
