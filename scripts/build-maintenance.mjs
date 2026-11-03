// A separate deployment artifact: never copy public/, bundles, examples or prerendered pages.
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
if (dirname(output) !== root || output === root) throw new Error('Unsafe maintenance output path');
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const file of ['index.html', 'maintenance.js', 'sw.js', 'robots.txt']) {
  copyFileSync(resolve(root, 'maintenance', file), resolve(output, file));
}
copyFileSync(resolve(root, 'public/favicon.svg'), resolve(output, 'favicon.svg'));
console.log('Construction-only build: ' + readdirSync(output).join(', '));
