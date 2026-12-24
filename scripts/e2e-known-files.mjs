// Files whose content the receiver already has (see receiveFile): sent with their fingerprint. Content this contact
// and we already exchanged isn't sent again; content we have from another chat comes like any file (its progress
// follows the bytes) but is only checked and thrown away, and the message points to our copy, unless Skip files I
// already have is ticked in Settings: then it isn't sent either (and the setting stays after a reload); bytes that
// don't match their fingerprint (a lying sender) arrive damaged, and our copy stays as it was. Zipped files too, and
// all of it after a reload. A received file is saved piece by piece as it comes, not kept in memory; a sender that
// lies about the size (more bytes, fewer, an endless size, a zip bomb) gets nothing saved. Chromium sends to Chromium
// and to WebKit. It reaches into the app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-known-files.mjs [folder]
// With a folder, the receiver's chat is saved there as a screenshot.
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];
const SIZE = 3 * 1024 * 1024;
const DONE = 1;
const FAILED = 2;
// FileError.Damaged.
const DAMAGED = 7;

const { check, fail, finish, note, section } = report;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(200)) {
    if (await test()) {
      return true;
    }
  }

  fail(`timed out: ${what}`);

  return false;
};

// Counts the bytes of files this page sends, and the pieces it saves (FileOp.WritePiece, to the file worker).
const watch = context => context.addInitScript(() => {
  const send = RTCDataChannel.prototype.send;
  const post = Worker.prototype.postMessage;

  window.__sent = 0;
  window.__written = 0;
  Worker.prototype.postMessage = function (message, ...rest) {
    window.__written += message?.request?.op === 3 ? 1 : 0;

    return post.call(this, message, ...rest);
  };
  RTCDataChannel.prototype.send = function (data) {
    if (this.label === 'file' && typeof data !== 'string') {
      window.__sent += data.byteLength;
    }

    return send.call(this, data);
  };
});

const user = async (type, name) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, { viewport: { width: 1000, height: 800 } });

  await watch(context);

  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  return { browser, page };
};

const openManual = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  await openManual(a);
  await openManual(b);
  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await a.keyboard.press('Escape');
  await b.keyboard.press('Escape');
};

// Contacts with these ids, so their chats are saved like a contact's: the manual connection's, and another.
const pretendContacts = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');

  for (const id of ['manual', 'other']) {
    const key = await newContactKey();

    contactKeys.set(id, key);
    store.dispatch(contactAdded({
      id,
      name: id,
      favourite: false,
      blocked: false,
      archived: false,
      verified: true,
      safety: 'test',
      identity: 'x',
      myKey: key.publicKey,
      secrets: ['s'.repeat(43)],
      sendSecret: 's'.repeat(43),
      lastConnected: null,
    }));
  }
});

// The same seed makes the same bytes: binary (not zipped) or text (zipped on the way).
const MAKE = `
  const make = (name, seed, text, size) => {
    const bytes = new Uint8Array(size);
    let x = seed * 2654435761 >>> 0 || 1;

    for (let i = 0; i < size; i += 1) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      bytes[i] = text ? 97 + (x & 7) : x & 255;
    }

    return new File([bytes], name, { type: text ? 'text/plain' : 'application/octet-stream' });
  };
`;

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => { ${s} })();`)(a),
  { s: source, a: arg },
);

// Sends a file to the manual contact; `lie`: the fingerprint of another seed goes with it.
const sendFile = (page, file) => run(page, `${MAKE}
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
  const { fingerprints } = await import('/web-rtc-chat/src/core/history/fingerprints.ts');
  const size = a.size ?? ${SIZE};
  const file = make(a.name, a.seed, a.text, size);

  if (a.lie !== undefined) {
    const { of } = fingerprints;
    const other = await of(make('x', a.lie, a.text, size));

    fingerprints.of = asked => (asked === file ? Promise.resolve(other) : of(asked));
  }

  window.__sent = 0;
  void store.dispatch(sendFiles('manual', [file]));
`, file);

// A file saved in the other chat, as one that came from someone else.
const keepFromElsewhere = (page, file) => run(page, `${MAKE}
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const { saveFileBytes } = await import('/web-rtc-chat/src/core/history/saveFileBytes.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const blob = make(a.name, a.seed, a.text, a.size ?? ${SIZE});
  const id = 'p.' + a.name;

  memoryFiles.set(memoryFileKey('other', id), blob);
  store.dispatch(chat.fileAdded({ key: 'other', file: {
    id, from: 'peer', name: blob.name, size: blob.size, mime: blob.type, url: null, transferred: 0, status: 0,
    at: Date.now(),
  } }));
  store.dispatch(chat.fileCompleted({ key: 'other', id, url: URL.createObjectURL(blob) }));
  await saveFileBytes('other', id, blob);
  await historySaver.flush();
  memoryFiles.delete(memoryFileKey('other', id));
`, file);

// Every progress a received file showed, by name.
const watchProgress = page => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  window.__progress = {};
  store.subscribe(() => {
    for (const m of store.getState().chat.conversations.manual ?? []) {
      if (m.kind === 1 && m.from === 'peer') {
        const seen = (window.__progress[m.name] ??= []);

        if (seen.at(-1) !== m.transferred) {
          seen.push(m.transferred);
        }
      }
    }
  });
`);

const fileIn = (page, name) => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return (store.getState().chat.conversations.manual ?? []).find(m => m.kind === 1 && m.name === a) ?? null;
`, name);

// What is saved of files, and the hash of a file as the app reads it (from memory, else storage).
const savedOf = (page, names) => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { loadFileBlob } = await import('/web-rtc-chat/src/core/history/loadFileBlob.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const { fileWrites } = await import('/web-rtc-chat/src/core/history/fileWrites.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  await historySaver.flush();
  await fileWrites(async () => undefined);

  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const all = Object.entries(store.getState().chat.conversations)
    .flatMap(([chat, list]) => list.filter(m => m.kind === 1).map(m => ({ chat, m })));
  const files = {};

  for (const { chat, m } of all.filter(({ m }) => a.includes(m.name))) {
    let hash = null;

    try {
      hash = hex(await crypto.subtle.digest('SHA-256', await (await loadFileBlob(chat, m)).arrayBuffer()));
    } catch (err) {
      hash = 'error: ' + err.message;
    }

    files[chat + '/' + m.name] = { hash, inMemory: memoryFiles.has(memoryFileKey(chat, m.id)), status: m.status };
  }

  return { blobs: (await data.blobs()).length, attachments: (await data.attachments()).length, files };
`, names);

const sentBytes = page => page.evaluate(() => window.__sent);

// How many pieces this page had saved when the file `name` was complete.
const writtenWhenDone = (page, name) => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  window.__writtenAt = {};
  store.subscribe(() => {
    const file = (store.getState().chat.conversations.manual ?? []).find(m => m.kind === 1 && m.name === a);

    if (file?.status === 1 && window.__writtenAt[a] === undefined) {
      window.__writtenAt[a] = window.__written;
    }
  });
`, name);

// What a lying sender sends: the file's offer on the control channel and its channel's first message, each as it is
// (strings, so they can say what JSON can't), then `bytes` (or `zipped`: a text of that many zeros, zipped) on the
// file's channel, which then closes.
const sendRaw = (page, { offer, start }, { bytes = 0, zipped = 0 }) => run(page, `
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');

  sessions.get('manual').channel.send(a.offer);

  const channel = sessions.get('manual').peer.createDataChannel('file', { ordered: true });

  channel.binaryType = 'arraybuffer';
  await new Promise(resolve => { channel.onopen = resolve; });

  // Like the app, it waits for the receiver's answer (it may refuse the file and close the channel).
  const answer = new Promise((resolve) => {
    channel.onmessage = e => resolve(e.data);
    channel.onclose = () => resolve(null);
  });

  channel.send(a.start);

  if (await answer !== 'go') {
    return 0;
  }

  let data = new Uint8Array(a.bytes);

  if (a.zipped) {
    const stream = new Blob([new Uint8Array(a.zipped)]).stream().pipeThrough(new CompressionStream('deflate-raw'));

    data = new Uint8Array(await new Response(stream).arrayBuffer());
  }

  for (let at = 0; at < data.length; at += 16384) {
    channel.send(data.slice(at, at + 16384));
  }

  await new Promise(resolve => setTimeout(resolve, 1500));
  channel.close();

  return data.length;
`, { offer, start, bytes, zipped });

// A file offered as `offer` says (see FileOfferSignal), whose channel then starts with `start` (see FileStart).
const lie = (offer, start) => ({
  offer: JSON.stringify({ t: 24, n: 1000, items: [{ t: 15, mime: 'x/y', ...offer }] }),
  start: JSON.stringify({ id: offer.id, hash: NO_MATCH, ...start }),
});

// A fingerprint the bytes sent don't match (see FileMeta.hash): the lies below are caught before it is checked.
const NO_MATCH = '0'.repeat(64);

// The contents saved on this page: their rows and what the file storage holds.
const contents = page => run(page, `
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');

  return { rows: (await data.blobs()).length, stored: (await fileStore.owners()).length };
`);

// Ticks or unticks Skip files I already have in Settings, Privacy; resolves whether it is ticked once the window
// closes.
const skipKnown = async (page, tick) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Privacy' }).click();

  const box = page.getByRole('checkbox', { name: 'Skip files I already have' });

  if (tick !== undefined) {
    await box.setChecked(tick);
  }

  const ticked = await box.isChecked();

  await page.getByRole('button', { name: 'Close', exact: true }).click();

  return ticked;
};

const arrived = (page, name, status = DONE) => waitFor(`${name} arrives`, 60, async () => (
  await fileIn(page, name))?.status === status);

const pair = async (typeB) => {
  const label = `chromium → ${typeB.name()}`;

  section(label);

  const a = await user(chromium, 'A');
  const b = await user(typeB, 'B');

  await connect(a.page, b.page);
  await pretendContacts(a.page);
  await pretendContacts(b.page);
  await watchProgress(b.page);

  // 1. A new file: sent whole, checked against its fingerprint, kept.
  await sendFile(a.page, { name: 'one.bin', seed: 1 });
  await arrived(b.page, 'one.bin');

  const first = await savedOf(b.page, ['one.bin']);

  check(await sentBytes(a.page) >= SIZE, `[${label}] a new file is sent whole`);
  check(first.blobs === 1 && !first.files['manual/one.bin'].hash.startsWith('error'), `[${label}] and kept`);

  // 2. The same content again, from the same contact: they say they have it, nothing is sent.
  await sendFile(a.page, { name: 'one again.bin', seed: 1 });
  await arrived(b.page, 'one again.bin');
  await waitFor('A sees it sent', 15, async () => (await fileIn(a.page, 'one again.bin'))?.status === DONE);

  const again = await savedOf(b.page, ['one.bin', 'one again.bin']);

  const resent = await sentBytes(a.page);

  check(resent === 0, `[${label}] the same content again from them: not sent (${resent} bytes)`);

  const pointed = again.blobs === 1 && again.attachments === 2
    && again.files['manual/one again.bin'].hash === first.files['manual/one.bin'].hash;

  check(pointed, `[${label}] it points to the copy we have`);

  // 3. Content we have from another chat: it comes like any file, and is thrown away.
  await keepFromElsewhere(b.page, { name: 'two.bin', seed: 2 });

  const before = await savedOf(b.page, ['two.bin']);

  await sendFile(a.page, { name: 'two.bin', seed: 2 });
  await arrived(b.page, 'two.bin');

  const known = await savedOf(b.page, ['two.bin']);
  const steps = await b.page.evaluate(() => window.__progress['two.bin']);

  check(await sentBytes(a.page) >= SIZE, `[${label}] content we have from someone else: they send it all`);

  const between = steps.filter(n => n > 0 && n < SIZE).length;

  check(between >= 3, `[${label}] its progress follows the bytes (${steps.length} steps)`);
  check(known.blobs === before.blobs, `[${label}] no second copy is saved`);
  check(known.files['manual/two.bin'].hash === before.files['other/two.bin'].hash
    && !known.files['manual/two.bin'].inMemory, `[${label}] it reads our copy, and its bytes weren't kept`);

  // 4. A lying fingerprint: the bytes of seed 3 claiming to be seed 7's, which we have from elsewhere only.
  await keepFromElsewhere(b.page, { name: 'seven.bin', seed: 7 });

  const seven = await savedOf(b.page, ['seven.bin']);

  await sendFile(a.page, { name: 'liar.bin', seed: 3, lie: 7 });
  await arrived(b.page, 'liar.bin', FAILED);
  check((await fileIn(b.page, 'liar.bin'))?.error === DAMAGED, `[${label}] bytes that aren't what they claim: damaged`);

  const after = await savedOf(b.page, ['seven.bin']);
  const untouched = after.files['other/seven.bin'].hash === seven.files['other/seven.bin'].hash;

  check(after.blobs === seven.blobs && untouched, `[${label}] and our copy is untouched`);

  // 5. A lying fingerprint for content we don't have: checked too.
  await sendFile(a.page, { name: 'liar2.bin', seed: 4, lie: 5 });
  await arrived(b.page, 'liar2.bin', FAILED);

  const liar2 = await fileIn(b.page, 'liar2.bin');

  check(liar2?.error === DAMAGED, `[${label}] a new file that isn't what it claims: damaged`);

  if (SHOTS) {
    await b.page.screenshot({ path: join(SHOTS, `known-files-${typeB.name()}.png`) });
  }

  // 6. A zipped file we have from elsewhere: unzipped, checked, thrown away.
  await keepFromElsewhere(b.page, { name: 'notes.txt', seed: 6, text: true, size: 2 * 1024 * 1024 });

  const textBefore = await savedOf(b.page, ['notes.txt']);

  await sendFile(a.page, { name: 'notes.txt', seed: 6, text: true, size: 2 * 1024 * 1024 });
  await arrived(b.page, 'notes.txt');

  const textAfter = await savedOf(b.page, ['notes.txt']);

  check(await sentBytes(a.page) < 2 * 1024 * 1024, `[${label}] a text file goes zipped`);

  const zippedKnown = textAfter.blobs === textBefore.blobs
    && textAfter.files['manual/notes.txt'].hash === textBefore.files['other/notes.txt'].hash;

  check(zippedKnown, `[${label}] zipped content we have: checked and pointed to our copy`);

  // 6b. With Skip files I already have ticked, content we have from another chat isn't sent either.
  check(!await skipKnown(b.page), `[${label}] Skip files I already have is off at first`);
  await skipKnown(b.page, true);
  await keepFromElsewhere(b.page, { name: 'eight.bin', seed: 8 });

  const eightBefore = await savedOf(b.page, ['eight.bin']);

  await sendFile(a.page, { name: 'eight.bin', seed: 8 });
  await arrived(b.page, 'eight.bin');
  await waitFor('A sees it sent', 15, async () => (await fileIn(a.page, 'eight.bin'))?.status === DONE);

  const eightAfter = await savedOf(b.page, ['eight.bin']);
  const skipped = await sentBytes(a.page);

  check(skipped === 0, `[${label}] ticked: content we have from someone else isn't sent (${skipped} bytes)`);

  const ourCopy = eightAfter.blobs === eightBefore.blobs
    && eightAfter.files['manual/eight.bin'].hash === eightBefore.files['other/eight.bin'].hash;

  check(ourCopy, `[${label}] and it points to our copy`);

  // 7. A big new file (its last piece not full) is saved piece by piece as it comes, and not kept in memory.
  await writtenWhenDone(b.page, 'big.bin');
  await sendFile(a.page, { name: 'big.bin', seed: 11, size: 24 * 1024 * 1024 + 12345 });
  await arrived(b.page, 'big.bin');

  const big = await savedOf(b.page, ['big.bin']);
  const ours = await savedOf(a.page, ['big.bin']);
  const writtenAt = await b.page.evaluate(() => window.__writtenAt['big.bin']);

  check(writtenAt >= 24, `[${label}] a big file is saved as it comes (${writtenAt} pieces before it was complete)`);
  check(!big.files['manual/big.bin'].inMemory, `[${label}] and isn't kept in memory`);
  check(big.files['manual/big.bin'].hash === ours.files['manual/big.bin'].hash, `[${label}] it reads back whole`);

  // 8. A sender that lies about the size: nothing of it is saved.
  const saved8 = await contents(b.page);

  await sendRaw(a.page, lie({ id: 'more', name: 'more.bin', size: 100000 }), { bytes: 200000 });
  await arrived(b.page, 'more.bin', FAILED);
  check((await fileIn(b.page, 'more.bin'))?.error === DAMAGED, `[${label}] more bytes than announced: damaged`);

  await sendRaw(a.page, lie({ id: 'less', name: 'less.bin', size: 200000 }), { bytes: 100000 });
  await arrived(b.page, 'less.bin', FAILED);
  check(true, `[${label}] fewer bytes, then the channel closes: failed`);

  const endless = {
    offer: '{"t":15,"id":"endless","name":"endless.bin","size":1e999,"mime":"x/y"}',
    start: `{"id":"endless","hash":"${NO_MATCH}"}`,
  };

  await sendRaw(a.page, endless, { bytes: 100000 });
  await pause(1000);
  check(!(await fileIn(b.page, 'endless.bin')), `[${label}] an endless size: refused`);

  // A zip bomb: a few KB that unzip into 64 MB, announced as 1 MB.
  const zeros = 64 * 1024 * 1024;
  const bombSize = await run(a.page, `
    const stream = new Blob([new Uint8Array(a)]).stream().pipeThrough(new CompressionStream('deflate-raw'));

    return (await new Response(stream).arrayBuffer()).byteLength;
  `, zeros);
  const bomb = lie({ id: 'bomb', name: 'bomb.txt', size: 1024 * 1024, mime: 'text/plain' }, { packed: bombSize });

  await sendRaw(a.page, bomb, { zipped: zeros });
  await arrived(b.page, 'bomb.txt', FAILED);

  const bombed = (await fileIn(b.page, 'bomb.txt'))?.error === DAMAGED;

  check(bombed, `[${label}] a zip bomb (64 MB in ${bombSize} bytes): damaged`);
  await pause(1000);

  const after8 = await contents(b.page);

  const nothing = after8.rows === saved8.rows && after8.stored === saved8.stored;

  check(nothing, `[${label}] and nothing of them is saved (${JSON.stringify([saved8, after8])})`);

  // 9. After a reload everything reads back from storage.
  const names = ['one.bin', 'one again.bin', 'two.bin', 'notes.txt', 'eight.bin', 'big.bin'];
  const saved = await savedOf(b.page, names);

  await b.page.reload();
  await b.page.getByRole('button', { name: 'Settings' }).waitFor();

  const reloaded = await savedOf(b.page, names);

  check(JSON.stringify(Object.values(reloaded.files).map(f => f.hash))
    === JSON.stringify(Object.values(saved.files).map(f => f.hash))
    && Object.values(reloaded.files).every(f => !f.hash.startsWith('error')), `[${label}] all of it after a reload`);
  check(reloaded.blobs === saved.blobs, `[${label}] still one copy of each content (${reloaded.blobs})`);
  check(await skipKnown(b.page), `[${label}] Skip files I already have is still ticked after a reload`);

  await a.browser.close();
  await b.browser.close();
};

try {
  await pair(chromium);
  await pair(webkit);
} catch (err) {
  fail(`crashed: ${err.stack ?? err}`);
}

finish();
