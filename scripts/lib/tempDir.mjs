import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dirs = [];

process.on('exit', () => dirs.forEach(dir => rmSync(dir, { recursive: true, force: true })));

// A folder for a test's own files, deleted when it ends.
export const tempDir = (name) => {
  const dir = mkdtempSync(join(tmpdir(), `e2e-${name}-`));

  dirs.push(dir);

  return dir;
};
