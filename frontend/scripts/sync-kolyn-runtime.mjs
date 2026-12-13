// Copies the pinned libraries of the Kolyn generated app runtime from node_modules into
// public/kolyn-runtime/v1/lib and writes manifest.json with their versions and SHA-256 hashes.
// Run with `node scripts/sync-kolyn-runtime.mjs`; `--check` only verifies (used by the test suite).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'public/kolyn-runtime/v1/lib');
const modules = join(root, 'node_modules');
const version = name => JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8')).version;
const fonts = readdirSync(join(modules, 'katex/dist/fonts')).filter(name => name.endsWith('.woff2')).sort();
const files = [
  ['three', 'three/build/three.module.min.js', 'three.module.min.js'],
  ['three', 'three/build/three.core.min.js', 'three.core.min.js'],
  ['katex', 'katex/dist/katex.min.js', 'katex.min.js'],
  ['katex', 'katex/dist/katex.min.css', 'katex.min.css'],
  ['acorn', 'acorn/dist/acorn.js', 'acorn.js'],
  ...fonts.map(name => ['katex', 'katex/dist/fonts/' + name, 'fonts/' + name]),
];
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const manifest = { runtime: '1', libraries: { three: version('three'), katex: version('katex'), acorn: version('acorn') }, files: {} };
const check = process.argv.includes('--check');
const problems = [];
mkdirSync(join(target, 'fonts'), { recursive: true });
for (const [, from, to] of files) {
  const source = join(modules, from), destination = join(target, to);
  manifest.files[to] = sha(source);
  if (check) { if (!existsSync(destination) || sha(destination) !== manifest.files[to]) problems.push(to); }
  else copyFileSync(source, destination);
}
const manifestPath = join(target, 'manifest.json');
const text = JSON.stringify(manifest, null, 2) + '\n';
if (check) {
  if (!existsSync(manifestPath) || readFileSync(manifestPath, 'utf8') !== text) problems.push('manifest.json');
  if (problems.length) { console.error('Kolyn runtime libraries are out of sync: ' + problems.join(', ')); process.exit(1); }
  console.log('Kolyn runtime libraries match node_modules.');
} else { writeFileSync(manifestPath, text); console.log('Synced ' + files.length + ' files.'); }
