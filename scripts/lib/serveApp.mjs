// Serves a built app at http://localhost:<port>/web-rtc-chat/ (0: any free port).
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const BASE = '/web-rtc-chat/';

// The .ts files hand out the app's modules to the tests (see buildApp.mjs).
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.ts': 'text/javascript',
  '.tsx': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

// Files are read once and kept: building again meanwhile changes nothing for the tests that are running.
const read = (kept, dir, path) => {
  if (!kept.has(path)) {
    const file = normalize(join(dir, path));

    if (!file.startsWith(dir)) {
      return null;
    }

    try {
      kept.set(path, readFileSync(file));
    } catch {
      return null;
    }
  }

  return kept.get(path);
};

export const serveApp = async (dir, port) => {
  const kept = new Map();
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const path = decodeURIComponent(pathname).replace(BASE, '') || 'index.html';
    const body = pathname.startsWith(BASE) ? read(kept, dir, path) : null;

    if (!body) {
      response.writeHead(404).end(`${pathname}: not in this build (scripts/lib/buildApp.mjs)`);

      return;
    }

    response.writeHead(200, {
      'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
      // Built files have their contents' hash in their name.
      'cache-control': path.startsWith('assets/') ? 'max-age=600' : 'no-cache',
    }).end(body);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });

  return server;
};
