// How much a first visit downloads before the app shows: the page and every script and stylesheet it names, zipped as
// the site sends them. Run by `npm run build`: over the limit, the build fails. What a start doesn't need belongs in a
// file of its own, loaded when it is first used (see src/features/later and core/loading/onDemand); raise the limit
// only for something every start needs.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 330;

const DIST = resolve(import.meta.dirname, '../dist');
const page = readFileSync(join(DIST, 'index.html'), 'utf8');
const files = [...page.matchAll(/(?:src|href)="[^"]*\/(assets\/[^"]+\.(?:js|css))"/g)].map(([, file]) => file);
const sizes = ['index.html', ...new Set(files)].map(file => ({
  file,
  kb: gzipSync(readFileSync(join(DIST, file))).length / 1000,
}));
const total = sizes.reduce((sum, { kb }) => sum + kb, 0);

console.log(`First download: ${Math.round(total)} KB zipped (at most ${LIMIT_KB})`);

if (!files.length || total > LIMIT_KB) {
  sizes.sort((a, b) => b.kb - a.kb).forEach(({ file, kb }) => console.error(`  ${Math.round(kb)} KB ${file}`));
  console.error(files.length ? 'Too big: see scripts/check-size.mjs' : 'No files found in dist/index.html');
  process.exit(1);
}
