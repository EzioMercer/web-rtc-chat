// Downloads SQLite3 Multiple Ciphers' official WebAssembly build (encrypted SQLite) from its GitHub release, checks
// it against the SHA-256 written here and puts sqlite3.mjs and sqlite3.wasm into src/vendor/sqlite3mc/. To update:
// change VERSION, SQLITE and SHA256 (from the release page, or the first run's error), run it, then the e2e tests.
// Run: node scripts/get-sqlite.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const VERSION = '2.7.1';
const SQLITE = '3.54.1';
const SHA256 = 'be082d143a7865d22a1bfa2a66c5fe1d04eff41b8a78a370e942ea6fc0f3afac';
const URL = `https://github.com/utelle/SQLite3MultipleCiphers/releases/download/v${VERSION}/`
  + `sqlite3mc-${VERSION}-sqlite-${SQLITE}-wasm.zip`;
const WANTED = ['jswasm/sqlite3.mjs', 'jswasm/sqlite3.wasm'];
const OUT = 'src/vendor/sqlite3mc/';

// The files of a zip, by name, read from its central directory (stored or deflated only).
const unzip = (zip) => {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));

  if (end < 0) {
    throw new Error('not a zip file');
  }

  const count = zip.readUInt16LE(end + 10);
  const files = new Map();
  let at = zip.readUInt32LE(end + 16);

  for (let i = 0; i < count; i += 1) {
    const method = zip.readUInt16LE(at + 10);
    const packedSize = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const packed = zip.subarray(start, start + packedSize);

    if (method !== 0 && method !== 8) {
      throw new Error(`${name}: unknown compression ${method}`);
    }

    const data = method === 0 ? packed : inflateRawSync(packed);

    if (data.length !== size) {
      throw new Error(`${name}: wrong size`);
    }

    files.set(name, data);
    at += 46 + nameLength + extraLength + commentLength;
  }

  return files;
};

const response = await fetch(URL);

if (!response.ok) {
  throw new Error(`${URL}: ${response.status}`);
}

const zip = Buffer.from(await response.arrayBuffer());
const hash = createHash('sha256').update(zip).digest('hex');

if (hash !== SHA256) {
  throw new Error(`SHA-256 is ${hash}, expected ${SHA256}: not the file this script was written for`);
}

const files = unzip(zip);

for (const wanted of WANTED) {
  const name = [...files.keys()].find(file => file.endsWith(`/${wanted}`));

  if (!name) {
    throw new Error(`${wanted} not in the zip`);
  }

  writeFileSync(OUT + wanted.split('/').pop(), files.get(name));
  console.log(`${OUT}${wanted.split('/').pop()}: ${files.get(name).length} bytes`);
}
