// Builds the deployable single-file page: src/index.html with every model in src/assets embedded as base64.
// Run: node src/build.mjs   (writes public/index.html)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const assets = { __COWBOY_GLB__: 'cowboy.glb', __GUITAR_GLB__: 'guitar.glb', __TREES_GLB__: 'trees.glb', __ROCKS_GLB__: 'rocks.glb', __LOGS_GLB__: 'logs.glb', __KETTLE_GLB__: 'kettle.glb', __WATCH_GLB__: 'watch.glb' };

let html = readFileSync(join(here, 'index.html'), 'utf8');
for (const [mark, file] of Object.entries(assets)) {
  if (!html.includes(mark)) throw new Error(`placeholder ${mark} missing from src/index.html`);
  html = html.replace(mark, readFileSync(join(here, 'assets', file)).toString('base64'));
}
mkdirSync(join(root, 'public'), { recursive: true });
writeFileSync(join(root, 'public', 'index.html'), html);
console.log(`public/index.html: ${(html.length / 1048576).toFixed(2)} MB`);
