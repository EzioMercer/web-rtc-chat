// A (Chromium) adds B (Firefox) and C (WebKit) with invites and connects, through the real public relays. Checks:
// both sides show the same safety code, A saves one key per contact, a text arrives, and after a reload A
// reconnects with its saved key. All run on the same machine, so the direct connection itself always works. The app
// is the one that ships, built here.
//   npm run e2e -- real-relays
// B=chromium C=chromium picks other browsers.
import { chromium, firefox, webkit } from 'playwright';
import { realBuild } from './lib/realBuild.mjs';
import { runParts } from './lib/runParts.mjs';
import { serveApp } from './lib/serveApp.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { report } from './report.mjs';

const BROWSERS = { chromium, firefox, webkit };

const { check, note, finish } = report;

// Each step needs the one before, so the first failure ends the run.
const fail = (message) => {
  report.fail(message);
  finish();
};

const user = async (type, name, appUrl) => {
  // In the cloud container the internet is reached through a proxy whose certificate only Chromium trusts, and
  // .local addresses (which browsers use to hide local IPs) can't be looked up.
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined;
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : { proxy, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } });
  const page = await (await browser.newContext({ ignoreHTTPSErrors: type !== chromium })).newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(appUrl);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Add contact' }).waitFor();

  return page;
};

const safetyCode = async page => (await page.getByRole('list', { name: 'Safety code' }).innerText()).replace(/\s+/g, ' ');

const showLogs = async (pages) => {
  for (const [page, name] of pages) {
    await page.getByRole('button', { name: 'Connection log' }).click();
    note(`${name} log:\n${await page.getByLabel('Connection log', { exact: true }).last().innerText()}`);
  }
};

// `a` invites `b`; both name each other and connect.
const add = async ([a, aName], [b, bName]) => {
  await a.getByRole('button', { name: 'Add contact' }).click();

  const link = await a.getByLabel('Invite link').inputValue({ timeout: 15000 });

  await a.getByRole('button', { name: 'Close' }).click();
  await b.getByRole('button', { name: 'Add contact' }).click();
  await b.getByRole('tab', { name: 'I have an invite' }).click();
  await b.getByLabel('Or paste their invite link').fill(link);
  await b.getByRole('button', { name: 'Open invite' }).click();
  await b.getByRole('textbox', { name: 'Name' }).fill(aName);
  await b.getByRole('button', { name: 'Add contact' }).last().click();
  await a.getByText('Someone used your invite').waitFor({ timeout: 30000 });
  await a.getByRole('textbox', { name: 'Name' }).fill(bName);
  await a.getByRole('button', { name: 'Accept' }).click();

  try {
    await a.getByRole('status').getByText('online', { exact: true }).waitFor({ timeout: 60000 });
    await b.getByRole('status').getByText('online', { exact: true }).waitFor({ timeout: 30000 });
  } catch {
    await showLogs([[a, aName], [b, bName]]);
    fail(`${aName} and ${bName} did not connect`);
  }

  const [codeA, codeB] = [await safetyCode(a), await safetyCode(b)];

  check(true, `${aName} and ${bName} connected through real relays. Safety code: ${codeA} | ${codeB}`);

  if (codeA !== codeB) {
    fail('the safety codes differ');
  }

  return codeA;
};

// What the app keeps outside its encrypted storage (only what is needed before unlock).
const plainKeys = page => page.evaluate(() => new Promise((resolve) => {
  const request = indexedDB.open('web-rtc-chat');

  request.onsuccess = () => {
    const get = request.result.transaction('kv').objectStore('kv').getAllKeys();

    get.onsuccess = () => resolve(get.result.map(String).sort());
  };
}));

const relays = async () => {
  const dir = tempDir('real-relays');

  await realBuild(dir);

  // Firefox's WebRTC fails on pages opened as localhost in the cloud container; 127.0.0.1 works.
  const appUrl = `http://127.0.0.1:${(await serveApp(dir, 0)).address().port}/web-rtc-chat/`;
  const a = await user(chromium, 'Alice', appUrl);
  const b = await user(BROWSERS[process.env.B ?? 'firefox'], 'Bob', appUrl);
  const c = await user(BROWSERS[process.env.C ?? 'webkit'], 'Carol', appUrl);

  const codeB = await add([a, 'Alice'], [b, 'Bob']);
  const codeC = await add([a, 'Alice'], [c, 'Carol']);

  if (codeB === codeC) {
    fail('two contacts have the same safety code');
  }

  // Our keys for the contacts are saved encrypted with the rest; the reconnect after the reload below signs with them.
  // Besides the protection and languages: SQLite's key (itself encrypted with the data key), which engine is used and
  // the difference between the world's time and the device clock's.
  const PLAIN = ['clock', 'dbkey', 'deviceKey', 'language', 'languages', 'meta', 'store'];

  if ((await plainKeys(a)).some(key => !PLAIN.includes(key))) {
    fail('only what is needed before unlock is kept unencrypted');
  }

  // The chat list shows chats with messages: an empty one opens from Contacts.
  await a.getByRole('button', { name: 'Contacts', exact: true }).click();
  await a.getByRole('dialog', { name: 'Contacts' }).getByRole('button', { name: /Bob/ }).click();
  await a.getByPlaceholder('Type a message…').fill('hello Bob');
  await a.keyboard.press('Enter');
  await b.getByText('hello Bob', { exact: true }).waitFor({ timeout: 15000 });
  check(true, 'a text arrived');

  await a.reload();
  await a.getByRole('button', { name: 'Contacts', exact: true }).click();
  await a.getByRole('dialog', { name: 'Contacts' }).getByRole('button', { name: /Carol/ }).click();
  await a.getByRole('status').getByText('online', { exact: true }).waitFor({ timeout: 60000 });
  await a.getByPlaceholder('Type a message…').fill('after reload');
  await a.keyboard.press('Enter');
  await c.getByText('after reload', { exact: true }).waitFor({ timeout: 15000 });
  check(true, 'after a reload, Alice reconnected with her saved key');
};

await runParts({ relays });
