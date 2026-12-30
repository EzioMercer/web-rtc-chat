// Downloads TinyASR's WebAssembly builds (speech to text) and its licence from its GitHub repository, as they are at
// one commit, checks them against the SHA-256 written here and puts them into src/vendor/tinyasr/. To update: change
// COMMIT and the sums (from the first run's error), run it, then the unit tests and `npm run e2e -- speech`.
// Run: node scripts/get-tinyasr.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const COMMIT = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84';
const FILES = {
  'web/tinyasr.wasm': 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'web/tinyasr-relaxed.wasm': '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d',
  'LICENSE': 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
};
const OUT = 'src/vendor/tinyasr/';

for (const [file, expected] of Object.entries(FILES)) {
  const url = `https://raw.githubusercontent.com/dkaraush/tinyasr/${COMMIT}/${file}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');

  if (hash !== expected) {
    throw new Error(`${file}: SHA-256 is ${hash}, expected ${expected}: not the file this script was written for`);
  }

  // The build serves the licence too, under a name that says what of.
  const name = OUT + (file === 'LICENSE' ? 'tinyasr-LICENSE.txt' : file.split('/').pop());

  writeFileSync(name, bytes);
  console.log(`${name}: ${bytes.length} bytes`);
}
