// The service worker's offline copy of the app, as GitHub Pages serves it. Builds two versions of the app, serves
// them the way GitHub Pages does (every file cached by the browser for 10 minutes, then asked again with its ETag),
// and records every request that reaches the server. Then, in Chromium, Firefox and WebKit: the first visit, a
// reload, a language downloaded and kept (only then), offline (that language too, not the others), a new version (one
// reload gets it; unchanged files aren't downloaded again; the old copy is deleted; the downloaded language comes
// along), a language removed, the map engine kept only with the real map on, and in Chromium a full reload and
// DevTools' "Disable cache".
//   npm run e2e -- offline
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { realBuild } from './lib/realBuild.mjs';
import { runParts } from './lib/runParts.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { report } from './report.mjs';

const BASE = '/web-rtc-chat/';

const { check, note, section } = report;

const waitFor = async (seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  return false;
};

// Two builds that differ only in their version, as two pushes would.
const dir = tempDir('offline');
const builds = {};

const build = (version) => {
  builds[version] = join(dir, version);

  return realBuild(builds[version], { GITHUB_SHA: `test-${version}` });
};

// Like GitHub Pages: max-age=600 and an ETag on everything, 304 when the ETag still fits.
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};
let served = null;
let requests = [];
// The site can't be reached: every connection is dropped.
let down = false;

const server = createServer((request, response) => {
  if (down) {
    request.socket.destroy();

    return;
  }

  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const inSite = path.slice(BASE.length);
  const file = normalize(join(served, path.endsWith('/') ? `${inSite}index.html` : inSite));

  try {
    if (!path.startsWith(BASE) || !file.startsWith(served) || statSync(file).isDirectory()) {
      throw new Error('not found');
    }

    const body = readFileSync(file);
    const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
    const fresh = request.headers['if-none-match'] === etag;

    requests.push({ path: inSite || '(page)', status: fresh ? 304 : 200, bytes: fresh ? 0 : body.length });
    response.writeHead(fresh ? 304 : 200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'max-age=600',
      'ETag': etag,
    });
    response.end(fresh ? undefined : body);
  } catch {
    requests.push({ path, status: 404, bytes: 0 });
    response.writeHead(404);
    response.end();
  }
});

let address = null;

// What reached the server since the last call, as "file 200 12.3 KB" lines.
const network = () => {
  const list = requests;

  requests = [];

  return list;
};

const describe = list => (list.length
  ? list.map(r => `${r.path} ${r.status}${r.bytes ? ` ${(r.bytes / 1024).toFixed(1)} KB` : ''}`).join(', ')
  : 'nothing');

// The files a build's worker keeps (besides the page).
const keptFiles = version => JSON.parse(readFileSync(join(builds[version], 'sw.js'), 'utf8')
  .match(/const FILES = (\[.*\]);/)[1]);

// Each language's files in a build (its texts and its emoji words), by code.
const languageFiles = version => JSON.parse(readFileSync(join(builds[version], 'sw.js'), 'utf8')
  .match(/const LANGUAGES = (\{.*\});/)[1]);

// The map engine's files in a build, kept only while the real map is on.
const mapFiles = version => JSON.parse(readFileSync(join(builds[version], 'sw.js'), 'utf8')
  .match(/const MAP = (\[.*\]);/)[1]);

// What the worker keeps: the files, the page, its notes of the languages on the device and whether the real map is
// on, and those languages' files.
const keptCount = (version, languages = []) => keptFiles(version).length + 3
  + languages.flatMap(code => languageFiles(version)[code]).length;

// Opens Settings, then its language window.
const openLanguages = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Language / }).click();
};

// A language's row in the language window, found by its own name's language.
const languageRow = (page, code) => page.locator(`[role="dialog"] li button:has(span[lang="${code}"])`);

// Offline: the browser's own offline switch (Playwright's breaks WebKit's reload, so WebKit only gets the next one),
// and the site unreachable.
const setOffline = async (context, type, offline) => {
  down = offline;

  if (type !== webkit) {
    await context.setOffline(offline);
  }
};

const assetOf = (version, prefix) => readFileSync(join(builds[version], 'index.html'), 'utf8')
  .match(new RegExp(`assets/${prefix}-[^"]+\\.js`))?.[0];

// The version the open page runs, and whether the worker controls it.
const state = page => page.evaluate(() => ({
  script: document.querySelector('script[type=module][src*="assets/index-"]')?.getAttribute('src') ?? '',
  controlled: Boolean(navigator.serviceWorker?.controller),
}));

// The worker's copies: cache names and how many files each holds.
const kept = page => page.evaluate(async () => Promise.all((await caches.keys()).map(async name => (
  { name, files: (await (await caches.open(name)).keys()).length }
))));

const appShows = page => page.getByRole('button', { name: 'Settings' }).isVisible().catch(() => false);

const run = async (type, name) => {
  section(`${name}`);
  served = builds.v1;
  network();

  const browser = await type.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const v2 = assetOf('v2', 'index');

  // The first visit: the app's start files, then the worker downloads the rest in the background.
  await page.goto(address);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  check(
    await waitFor(20, async () => (await kept(page)).some(cache => (
      cache.name === 'app-test-v1' && cache.files === keptCount('v1')
    ))),
    `${name}: the first visit keeps all ${keptCount('v1')} files (${JSON.stringify(await kept(page))})`,
  );
  note(`${name}: first visit asked for: ${describe(network())}`);

  // A reload: only the page (and the worker and version checks) are asked.
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  const reload = network();

  note(`${name}: reload asked for: ${describe(reload)}`);
  check(reload.every(r => !r.path.startsWith('assets/')), `${name}: a reload asks for no app files`);
  check((await state(page)).controlled, `${name}: the worker serves the page`);

  // A language downloaded: from then on the worker keeps its file too.
  await openLanguages(page);
  await languageRow(page, 'ru').click();
  await page.getByRole('heading', { name: 'Язык' }).waitFor();
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  check(
    await waitFor(10, async () => (await kept(page)).some(cache => cache.files === keptCount('v1', ['ru']))),
    `${name}: a downloaded language is kept (${JSON.stringify(await kept(page))})`,
  );
  check(
    network().filter(r => r.path.startsWith('assets/')).every(r => languageFiles('v1').ru.includes(r.path)),
    `${name}: choosing it downloaded only its files`,
  );

  // Offline: the app opens, and so does Profile info, from the kept files.
  await setOffline(context, type, true);
  await page.reload();
  check(await waitFor(10, () => appShows(page)), `${name}: offline, the app opens`);
  await openLanguages(page);

  // (WebKit here only loses the site, its browser still says online: see setOffline.)
  if (type !== webkit) {
    check(await languageRow(page, 'de').isDisabled(), `${name}: offline, a language never downloaded can't be chosen`);
  }

  // The downloaded one switches, from the kept file.
  await languageRow(page, 'ru').click();
  check(
    await waitFor(10, () => page.getByRole('heading', { name: 'Язык' }).isVisible()),
    `${name}: offline, the downloaded language can be chosen`,
  );
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  await page.getByRole('button', { name: 'Back' }).click();
  // A moment, as a person would take: in WebKit, a new version loaded straight after a switch sometimes can't read
  // the kept copy and downloads every file again (seen in about half the runs; never after half a second).
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: /Profile info/ }).click();
  check(
    await waitFor(10, () => page.getByRole('textbox', { name: 'Phone number' }).isVisible()),
    `${name}: offline, Profile info opens (phone library and flags kept)`,
  );
  await setOffline(context, type, false);
  network();

  // A new version is out: one reload runs it, and unchanged files aren't downloaded again.
  served = builds.v2;
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  const after = await state(page);

  check(after.script.endsWith(v2), `${name}: one reload runs the new version (${after.script})`);
  await waitFor(20, async () => (await kept(page)).map(cache => cache.name).join() === 'app-test-v2');

  const update = network();

  note(`${name}: new version asked for: ${describe(update)}`);

  // Changed: the main file and those that import from it by name. The libraries keep their names.
  const assets = update.filter(r => r.path.startsWith('assets/') && r.status === 200).map(r => r.path).sort();
  const changed = keptFiles('v2').filter(file => !keptFiles('v1').includes(file)).sort();

  check(
    JSON.stringify(assets) === JSON.stringify(changed),
    `${name}: only changed files are downloaded (${assets.join(', ')})`,
  );
  check(
    ['phone-', 'flags-', 'jsQR-'].every(lib => !assets.some(file => file.includes(lib))),
    `${name}: the phone library, flags and QR scanner aren't downloaded again`,
  );
  check(
    JSON.stringify(await kept(page)) === JSON.stringify([{ name: 'app-test-v2', files: keptCount('v2', ['ru']) }]),
    `${name}: the old version's copy is deleted, the downloaded language kept (${JSON.stringify(await kept(page))})`,
  );

  await setOffline(context, type, true);
  await page.reload();
  check(
    await waitFor(10, () => appShows(page)) && (await state(page)).script.endsWith(v2),
    `${name}: offline after the update, the new version opens`,
  );
  await openLanguages(page);
  await languageRow(page, 'ru').click();
  check(
    await waitFor(10, () => page.getByRole('heading', { name: 'Язык' }).isVisible()),
    `${name}: offline after the update, the downloaded language still switches`,
  );
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  await setOffline(context, type, false);

  // Removed: its file is dropped.
  await page.getByRole('button', { name: 'Remove Russian from this device' }).click();
  check(
    await waitFor(10, async () => JSON.stringify(await kept(page)) === JSON.stringify([
      { name: 'app-test-v2', files: keptCount('v2') },
    ])),
    `${name}: a removed language's file is dropped (${JSON.stringify(await kept(page))})`,
  );
  await page.getByRole('button', { name: 'Close' }).click();

  // The real map on: the map engine's files are kept too; back to the drawn map, they are dropped.
  const onlyV2 = count => async () => JSON.stringify(await kept(page)) === JSON.stringify([
    { name: 'app-test-v2', files: count },
  ]);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Maps' }).click();
  await page.getByText('Real map', { exact: true }).click();
  check(
    await waitFor(10, onlyV2(keptCount('v2') + mapFiles('v2').length)),
    `${name}: with the real map, its ${mapFiles('v2').length} files are kept (${JSON.stringify(await kept(page))})`,
  );
  await page.getByText('Drawn map', { exact: true }).click();
  check(
    await waitFor(10, onlyV2(keptCount('v2'))),
    `${name}: back to the drawn map, they are dropped (${JSON.stringify(await kept(page))})`,
  );
  await page.getByRole('button', { name: 'Close' }).last().click();
  network();

  if (type === chromium) {
    const cdp = await context.newCDPSession(page);

    // A full reload (Ctrl+Shift+R) skips the worker and the browser's cache: everything comes from the site.
    await cdp.send('Page.reload', { ignoreCache: true });
    await page.waitForLoadState('load');
    await page.getByRole('button', { name: 'Settings' }).waitFor();

    const full = network();

    note(`${name}: full reload asked for: ${describe(full)}`);
    check(!(await state(page)).controlled, `${name}: a full reload isn't served by the worker`);

    // The next ordinary reload is the worker's again.
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    check((await state(page)).controlled, `${name}: the next reload is the worker's again`);
    note(`${name}: reload after it asked for: ${describe(network())}`);

    // DevTools' "Disable cache" turns off the browser's cache only: the worker still serves the files.
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();

    const disabled = network();

    note(`${name}: reload with "Disable cache" asked for: ${describe(disabled)}`);
    check(disabled.every(r => !r.path.startsWith('assets/')), `${name}: with "Disable cache", no app files are asked`);
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  }

  await browser.close();
};

// One part: the browsers share the two builds, which take longer than the tests.
const engines = async () => {
  try {
    await Promise.all([build('v1'), build('v2')]);
    // Any free port, so it can run beside other tests.
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    address = `http://127.0.0.1:${server.address().port}${BASE}`;

    for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
      await run(type, name);
    }
  } finally {
    server.close();
  }
};

await runParts({ engines });
