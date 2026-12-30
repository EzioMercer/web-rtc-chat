// The service worker's copy of the app, as GitHub Pages serves it. Builds two versions of the app (and makes more out
// of the second one: only their names differ, or a broken one), serves them the way GitHub Pages does (every file
// cached by the browser for 10 minutes, then asked again with its ETag), and records every request that reaches the
// server. Then, in Chromium, Firefox and WebKit: the first visit, a reload that asks the site for neither the page nor
// a file, a language downloaded and kept (only then), offline (that language too, not the others), a new version
// (downloaded beside the one in use, only what changed, then said; Reload opens it; the old copy is deleted; the
// downloaded language comes along), several versions in a row, another tab still on the old one, a version that can't
// be downloaded whole, a kept page that can't start, a language removed, the map engine kept only with the real map
// on, and in Chromium a full reload and DevTools' "Disable cache".
//   npm run e2e -- offline
// ENGINE=chromium (or firefox, webkit) runs one browser.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, extname, join, normalize } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { realBuild } from './lib/realBuild.mjs';
import { runParts } from './lib/runParts.mjs';
import { soon } from './lib/soon.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { report } from './report.mjs';

const BASE = '/web-rtc-chat/';

const { check, note, section } = report;

// Two builds that differ only in their version, as two pushes would.
const dir = tempDir('offline');
const builds = {};

const build = (version) => {
  builds[version] = join(dir, version);

  return realBuild(builds[version], { GITHUB_SHA: `test-${version}` });
};

const read = (version, file) => readFileSync(join(builds[version], file), 'utf8');

const assetOf = (version, prefix) => read(version, 'index.html')
  .match(new RegExp(`assets/${prefix}-[^"]+\\.js`))?.[0];

// One more version made out of v2, a while newer: its name and time in every file that has them. Those files get new
// names, as a build would give them, and so do the ones that name them. `change`: what its first file is instead.
const release = (version, minutes, change = code => code) => {
  builds[version] = join(dir, version);
  cpSync(builds.v2, builds[version], { recursive: true });

  const { built } = JSON.parse(read('v2', 'version.json'));
  const texts = new Map(readdirSync(builds.v2, { recursive: true })
    .filter(file => /\.(js|html|json)$/.test(file)).map(file => [file, read('v2', file)]));
  const scripts = [...texts.keys()].filter(file => /^assets.*\.js$/.test(file)).map(file => basename(file));
  const changed = new Set(['test-v2', String(built)]);

  for (let before = 0; before !== changed.size;) {
    before = changed.size;

    for (const script of scripts) {
      if ([...changed].some(word => texts.get(join('assets', script)).includes(word))) {
        changed.add(script);
      }
    }
  }

  const renamed = name => (scripts.includes(name) && changed.has(name) ? name.replace(/\.js$/, `${version}.js`) : name);

  for (const [file, text] of texts) {
    const words = [...changed].reduce((all, word) => all.replaceAll(word, renamed(word)), text)
      .replaceAll('test-v2', `test-${version}`)
      .replaceAll(String(built), String(built + minutes * 60_000));

    rmSync(join(builds[version], file));
    writeFileSync(join(builds[version], file.replace(basename(file), renamed(basename(file)))), words);
  }

  const first = assetOf(version, 'index');

  writeFileSync(join(builds[version], first), change(read(version, first)));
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
// Files the site doesn't have (yet), by the start of their names.
let missing = [];

const server = createServer((request, response) => {
  if (down) {
    request.socket.destroy();

    return;
  }

  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const inSite = path.slice(BASE.length);
  const file = normalize(join(served, path.endsWith('/') ? `${inSite}index.html` : inSite));

  try {
    const absent = missing.some(start => inSite.startsWith(start));

    if (!path.startsWith(BASE) || absent || !file.startsWith(served) || statSync(file).isDirectory()) {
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

// The speech engine's, kept only once voice messages are written out here.
const speechFiles = version => JSON.parse(readFileSync(join(builds[version], 'sw.js'), 'utf8')
  .match(/const SPEECH = (\[.*\]);/)[1]);

// What the worker keeps: the files, the page, its notes of the languages on the device, whether the real map is on and
// whether speech is written out here, and those languages' files.
const keptCount = (version, languages = []) => keptFiles(version).length + 4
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

// The version the open page runs, and whether the worker controls it.
const state = page => page.evaluate(() => ({
  script: document.querySelector('script[type=module][src*="assets/index-"]')?.getAttribute('src') ?? '',
  controlled: Boolean(navigator.serviceWorker?.controller),
}));

// The worker's copies: cache names and how many files each holds.
const kept = page => page.evaluate(async () => Promise.all((await caches.keys()).map(async name => (
  { name, files: (await (await caches.open(name)).keys()).length }
))));

// Whether a version's set is here whole: the page is put there last.
const whole = (page, version) => page.evaluate(async (end) => {
  const name = (await caches.keys()).find(name => name.includes(end));

  return Boolean(name && await caches.match(new URL('./', location.href).href, { cacheName: name }));
}, `-test-${version}`);

// A version's set and nothing else, with this many files. It is opened only once it is alone: opening one that the
// worker has just deleted would make it again, empty.
const onlySet = async (page, version, files) => {
  const names = await page.evaluate(() => caches.keys());

  return names.length === 1 && names[0].includes(`-test-${version}-`) && (await kept(page))[0].files === files;
};

// Reloads the page. With Playwright attached, Chromium's page sometimes stands still for good while a new version's
// worker takes over (about one update in four; never in 452 updates without it): its address is then opened again.
const reload = async (page) => {
  try {
    await page.reload({ timeout: 10_000 });
  } catch (err) {
    if (!err.message.includes('Timeout')) {
      throw err;
    }

    note('a reload stood still and was done again');
    await page.goto(page.url());
  }
};

const appShows = page => page.getByRole('button', { name: 'Settings' }).isVisible().catch(() => false);

const run = async (type, name) => {
  section(`${name}`);
  served = builds.v1;
  network();

  const browser = await type.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  const runs = async version => (await state(page)).script.endsWith(assetOf(version, 'index'));

  const notice = page.getByText('A new version is available.');

  // Back to the tab after a while, as the browser says it: the app looks for a new version.
  let away = 0;

  const comeBack = () => page.evaluate((ms) => {
    const now = performance.now;

    performance.now = () => now.call(performance) + ms;
    document.dispatchEvent(new Event('visibilitychange'));
    performance.now = now;
  }, away += 11 * 60_000);

  // Opened, and of that version.
  const opens = async version => await soon(() => appShows(page), 10000) && await runs(version);

  // The first visit: the app's start files, then the worker downloads the rest in the background.
  await page.goto(address);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  check(
    await soon(() => onlySet(page, 'v1', keptCount('v1')), 20000),
    `${name}: the first visit keeps all ${keptCount('v1')} files (${JSON.stringify(await kept(page))})`,
  );
  note(`${name}: first visit asked for: ${describe(network())}`);

  // A reload: the page opens from the kept copy; only the worker and the version are asked for, after it.
  await reload(page);
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await page.waitForTimeout(1500);

  const again = network();

  note(`${name}: reload asked for: ${describe(again)}`);
  check(
    again.every(r => ['sw.js', 'version.json'].includes(r.path)),
    `${name}: a reload asks for neither the page nor its files`,
  );
  check((await state(page)).controlled, `${name}: the worker serves the page`);

  // A language downloaded: from then on the worker keeps its file too.
  await openLanguages(page);
  await languageRow(page, 'ru').click();
  await page.getByRole('heading', { name: 'Язык' }).waitFor();
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  check(
    await soon(() => onlySet(page, 'v1', keptCount('v1', ['ru'])), 10000),
    `${name}: a downloaded language is kept (${JSON.stringify(await kept(page))})`,
  );
  check(
    network().filter(r => r.path.startsWith('assets/')).every(r => languageFiles('v1').ru.includes(r.path)),
    `${name}: choosing it downloaded only its files`,
  );

  // Offline: the app opens, and so does Profile info, from the kept files.
  await setOffline(context, type, true);
  await reload(page);
  check(await soon(() => appShows(page), 10000), `${name}: offline, the app opens`);
  await openLanguages(page);

  // (WebKit here only loses the site, its browser still says online: see setOffline.)
  if (type !== webkit) {
    check(await languageRow(page, 'de').isDisabled(), `${name}: offline, a language never downloaded can't be chosen`);
  }

  // The downloaded one switches, from the kept file.
  await languageRow(page, 'ru').click();
  check(
    await soon(() => page.getByRole('heading', { name: 'Язык' }).isVisible(), 10000),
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
    await soon(() => page.getByRole('textbox', { name: 'Phone number' }).isVisible(), 10000),
    `${name}: offline, Profile info opens (phone library and flags kept)`,
  );
  await setOffline(context, type, false);
  network();

  // A new version is out: its files are downloaded beside the ones in use (only those that changed), then it is said.
  served = builds.v2;
  await comeBack();

  const said = await soon(() => notice.isVisible(), 20000);

  check(said, `${name}: a new version is said (asked for: ${describe(requests)})`);
  check(
    await runs('v1') && await whole(page, 'v1') && await whole(page, 'v2'),
    `${name}: with its files here, beside the old ones`,
  );

  const update = network();

  note(`${name}: new version asked for: ${describe(update)}`);

  // Changed: the main file and those that import from it by name. The libraries keep their names.
  const assets = update.filter(r => r.path.startsWith('assets/') && r.status === 200).map(r => r.path).sort();
  const changed = [...keptFiles('v2'), ...languageFiles('v2').ru]
    .filter(file => ![...keptFiles('v1'), ...languageFiles('v1').ru].includes(file)).sort();

  check(
    JSON.stringify(assets) === JSON.stringify(changed),
    `${name}: only changed files are downloaded (${assets.join(', ')})`,
  );
  check(
    ['phone-', 'flags-', 'jsQR-'].every(lib => !assets.some(file => file.includes(lib))),
    `${name}: the phone library, flags and QR scanner aren't downloaded again`,
  );

  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Reload' }).click();
  await soon(() => runs('v2'), 10000);
  check(await opens('v2'), `${name}: Reload opens it (${(await state(page)).script})`);
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2', ['ru'])), 20000),
    `${name}: the old version's copy is deleted, the downloaded language kept (${JSON.stringify(await kept(page))})`,
  );
  check(
    network().every(r => ['sw.js', 'version.json'].includes(r.path)),
    `${name}: nothing more is downloaded for it`,
  );
  await page.waitForTimeout(1500);
  check(await notice.count() === 0, `${name}: and it isn't said again`);

  await setOffline(context, type, true);
  await reload(page);
  check(
    await opens('v2'),
    `${name}: offline after the update, the new version opens`,
  );
  await openLanguages(page);
  await languageRow(page, 'ru').click();
  check(
    await soon(() => page.getByRole('heading', { name: 'Язык' }).isVisible(), 10000),
    `${name}: offline after the update, the downloaded language still switches`,
  );
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  await setOffline(context, type, false);

  // Removed: its file is dropped.
  await page.getByRole('button', { name: 'Remove Russian from this device' }).click();
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2')), 10000),
    `${name}: a removed language's file is dropped (${JSON.stringify(await kept(page))})`,
  );
  await page.getByRole('button', { name: 'Close' }).click();

  // The real map on: the map engine's files are kept too; back to the drawn map, they are dropped.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Maps' }).click();
  await page.getByText('Real map', { exact: true }).click();
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2') + mapFiles('v2').length), 10000),
    `${name}: with the real map, its ${mapFiles('v2').length} files are kept (${JSON.stringify(await kept(page))})`,
  );
  await page.getByText('Drawn map', { exact: true }).click();
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2')), 10000),
    `${name}: back to the drawn map, they are dropped (${JSON.stringify(await kept(page))})`,
  );
  await page.getByRole('button', { name: 'Close' }).last().click();

  // The speech engine's the same way, as keepSpeechFiles says it.
  const speech = on => page.evaluate(async (value) => {
    (await navigator.serviceWorker.ready).active.postMessage({ speech: value });
  }, on);

  await speech(true);
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2') + speechFiles('v2').length), 10000)
    && speechFiles('v2').length >= 3,
    `${name}: with voice messages as text, the engine's ${speechFiles('v2').length} files are kept (${
      JSON.stringify(await kept(page))})`,
  );
  await speech(false);
  check(
    await soon(() => onlySet(page, 'v2', keptCount('v2')), 10000),
    `${name}: without them, they are dropped (${JSON.stringify(await kept(page))})`,
  );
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
    await reload(page);
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    check((await state(page)).controlled, `${name}: the next reload is the worker's again`);
    note(`${name}: reload after it asked for: ${describe(network())}`);

    // DevTools' "Disable cache": the worker is still asked, and asks the site for everything.
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await reload(page);
    await page.getByRole('button', { name: 'Settings' }).waitFor();

    const disabled = network();

    note(`${name}: reload with "Disable cache" asked for: ${describe(disabled)}`);
    check(
      ['(page)', assetOf('v2', 'index')].every(file => disabled.some(r => r.path === file)) && await runs('v2'),
      `${name}: with "Disable cache", the page and its files come from the site`,
    );
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  }

  // Several versions in a row, never waited for: each opening shows the newest one that is here whole.
  served = builds.v3;
  await reload(page);
  check(await opens('v2'), `${name}: the kept version opens while a newer one is out`);
  check(
    await whole(page, 'v2') && await soon(() => whole(page, 'v3'), 20000),
    `${name}: which is downloaded meanwhile`,
  );

  // Another tab, waiting for its turn, which it gets once the first one reloads.
  const other = await context.newPage();

  await other.goto(address);
  await other.getByRole('heading', { name: 'Open in another tab' }).waitFor();
  served = builds.v4;
  await reload(page);
  check(await soon(() => runs('v3'), 10000), `${name}: the next opening shows it`);
  check(
    await soon(() => whole(page, 'v4'), 20000),
    `${name}: the one after it is downloaded too`,
  );
  check(
    (await kept(page)).length === 3,
    `${name}: with another tab open, no version it could need is deleted (${JSON.stringify(await kept(page))})`,
  );
  await other.close();
  await reload(page);
  check(await opens('v4'), `${name}: and opens next`);
  check(
    await soon(() => onlySet(page, 'v4', keptCount('v4')), 20000),
    `${name}: alone again, only its copy stays (${JSON.stringify(await kept(page))})`,
  );
  await page.waitForTimeout(1500);
  check(await notice.count() === 0, `${name}: nothing newer is said then`);

  // One that can't be downloaded whole: never opened from the copy, but said, and Reload opens it from the site.
  missing = ['assets/jsQR-', 'icon-512'];
  served = builds.v5;
  await comeBack();
  check(await soon(() => notice.isVisible(), 20000), `${name}: a version whose files aren't all there is said`);
  await reload(page);
  check(await opens('v4'), `${name}: a reload doesn't open it`);
  check(await soon(() => notice.isVisible(), 20000), `${name}: it is said again`);
  await page.getByRole('button', { name: 'Reload' }).click();
  await soon(() => runs('v5'), 10000);
  check(await opens('v5'), `${name}: the notice's Reload does, from the site`);
  check(new URL(page.url()).search === '', `${name}: with the ordinary address (${page.url()})`);
  missing = [];
  await comeBack();
  await reload(page);
  check(
    await soon(() => whole(page, 'v5'), 20000),
    `${name}: it is kept once its files are all there`,
  );

  // One that can't start: the page's own words, whose Reload asks the site, which has a better one by then.
  served = builds.v6;
  await reload(page);
  await soon(() => whole(page, 'v6'), 20000);
  await reload(page);
  check(
    await soon(() => page.getByRole('heading', { name: 'P2P Chat couldn\'t open' }).isVisible(), 10000),
    `${name}: a version that can't start says so`,
  );
  served = builds.v7;
  await page.getByRole('button', { name: 'Reload' }).click();
  await soon(() => runs('v7'), 10000);
  check(await opens('v7'), `${name}: its Reload opens the one the site has now`);
  check(
    await soon(() => onlySet(page, 'v7', keptCount('v7')), 20000),
    `${name}: which is the only one kept (${JSON.stringify(await kept(page))})`,
  );
  await setOffline(context, type, true);
  await reload(page);
  check(await opens('v7'), `${name}: also offline`);
  await setOffline(context, type, false);

  await browser.close();
};

// One part: the browsers share the builds, which take a while.
const engines = async () => {
  try {
    // One after the other: each knows when it was built, and v2 is the newer one.
    await build('v1');
    await build('v2');
    release('v3', 1);
    release('v4', 2);
    release('v5', 3);
    release('v6', 4, () => 'throw new Error("This version can\'t start");');
    release('v7', 5);
    // Any free port, so it can run beside other tests.
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    address = `http://127.0.0.1:${server.address().port}${BASE}`;

    for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
      if (!process.env.ENGINE || process.env.ENGINE === name.toLowerCase()) {
        await run(type, name);
      }
    }
  } finally {
    server.close();
  }
};

await runParts({ engines });
