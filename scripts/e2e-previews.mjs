// What files show in a chat, and when they are read. "read": in Chromium, Firefox and WebKit with saved files (after a
// reload): a picture and a sound are read from storage only near the screen, let go of once far from it with their
// place kept as big, and read again on the way back; one being played stays; a zip and a PDF are never read for being
// on screen, only checked, and say so when their content is missing. "pair": Chromium with Chromium and with WebKit
// (Firefox can't connect to another browser in the cloud container): a picture's and a video's size measured when
// chosen and sent with it, its place as big before it comes, the list at its end the whole time, also for one sent
// without a size or with a wrong one, and one saved without. "drawn": a chat with pictures of many shapes at its end
// when opened, on a phone and a computer in each browser, with screenshots if a folder is given.
//   npm run e2e -- previews [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];

const { note, section, problem } = report;

const check = (what, ok) => report.check(ok, what);

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 10; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(100);
  }

  problem(`timed out: ${what}`);

  return false;
};

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const start = async (type, options = {}) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, { locale: 'en-GB', viewport: { width: 1000, height: 700 }, ...options });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  return { browser, page };
};

const reload = async (page) => {
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const list = page => page.getByRole('region', { name: 'Messages' });

// Where the list is: how far from its end and its top, and how high it is.
const where = page => list(page).evaluate(el => ({
  end: Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
  height: el.scrollHeight,
}));

const bubble = (page, name) => page.locator('[data-id]').filter({ hasText: name });

const saved = page => page.evaluate(async () => {
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');

  await historySaver.flush();

  return store.getState().chat.notes.messages.every(m => m.kind !== 1 || fileIndex.of('notes', m.id));
});

// Files in Notes, then enough texts that they are far from the end of the chat.
const files = async (type) => {
  const name = type.name();

  section(`${name}: when files are read`);

  const { browser, page } = await start(type);

  await page.evaluate(async (texts) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
    const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

    const picture = await new Promise((resolve) => {
      const canvas = document.createElement('canvas');

      canvas.width = 800;
      canvas.height = 600;
      canvas.getContext('2d').fillRect(0, 0, 800, 600);
      canvas.toBlob(resolve, 'image/png');
    });
    // Twenty seconds of silence, a WAV file.
    const seconds = 20;
    const wav = new DataView(new ArrayBuffer(44 + 8000 * seconds));

    const word = (at, text) => [...text].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));

    word(0, 'RIFF');
    wav.setUint32(4, 36 + 8000 * seconds, true);
    word(8, 'WAVEfmt ');
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true);
    wav.setUint32(24, 8000, true);
    wav.setUint32(28, 8000, true);
    wav.setUint16(32, 1, true);
    wav.setUint16(34, 8, true);
    word(36, 'data');
    wav.setUint32(40, 8000 * seconds, true);
    new Uint8Array(wav.buffer, 44).fill(128);

    const noise = crypto.getRandomValues(new Uint8Array(60_000));

    await store.dispatch(sendFiles('notes', [
      new File([picture], 'photo.png', { type: 'image/png' }),
      new File([wav.buffer], 'song.wav', { type: 'audio/wav' }),
      new File([noise], 'things.zip', { type: 'application/zip' }),
      new File([noise.slice(0, 50_000)], 'lost.zip', { type: 'application/zip' }),
      new File(['%PDF-1.4'], 'paper.pdf', { type: 'application/pdf' }),
    ]));

    for (let i = 0; i < texts; i += 1) {
      store.dispatch(sendMessage('notes', `note ${i}`));
    }
  }, 120);
  await waitFor('files saved', 20, () => saved(page));
  // One whose content was lost.
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const lost = store.getState().chat.notes.messages.find(m => m.name === 'lost.zip');

    await fileStore.remove([fileIndex.of('notes', lost.id).id]);
  });
  await reload(page);
  // Counts what is read of each file from here on.
  await page.evaluate(async () => {
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const read = fileStore.read;

    window.reads = [];
    fileStore.read = (shape, n) => {
      window.reads.push(shape.size);

      return read(shape, n);
    };
  });

  const reads = () => page.evaluate(() => window.reads.length);

  await page.getByText('Notes', { exact: true }).first().click();
  await bubble(page, 'note 119').waitFor();

  const up = async () => {
    await list(page).evaluate((el) => {
      el.scrollTop = 0;
    });
    await pause(100);
  };

  await waitFor('the chat read up to its files', 20, async () => {
    await up();

    return await bubble(page, 'photo.png').count() > 0;
  });
  await up();

  const photo = bubble(page, 'photo.png').locator('img');
  const song = bubble(page, 'song.wav').locator('audio');

  await waitFor('the picture shown', 10, () => photo.evaluate(img => img.complete && img.naturalWidth === 800));
  check('a picture near the screen is read and shown', await photo.isVisible());
  await waitFor('the sound read', 10, () => song.evaluate(el => el.src.startsWith('blob:')));
  await pause(500);
  check(`a zip and a PDF on screen aren't read (${await reads()} pieces)`, await reads() === 2);
  check(
    'a zip can be opened',
    await bubble(page, 'things.zip').getByRole('button', { name: 'things.zip' }).isVisible(),
  );
  check(
    'one whose content is missing says so',
    await bubble(page, 'lost.zip').getByText('This file is missing on this device.').isVisible()
    && await bubble(page, 'lost.zip').getByRole('button', { name: 'lost.zip' }).count() === 0,
  );
  await shot(page, `files-${name}`);

  const { height } = await where(page);

  const down = () => list(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });

  await down();
  await waitFor('the picture let go of', 10, async () => await photo.count() === 0);
  check('far from the screen, the picture is let go of', await photo.count() === 0);
  check('and the sound', await song.evaluate(el => !el.src));
  check('nothing moves as they go', (await where(page)).height === height);
  await up();
  await waitFor('the picture shown again', 10, () => photo.evaluate(img => img.complete && img.naturalWidth === 800));
  check('back near the screen, it is read again', await reads() === 4);
  check('nothing moves as they come back', (await where(page)).height === height);

  // Played, it goes on wherever the list is; stopped halfway, it is still there.
  await waitFor('the sound read again', 10, () => song.evaluate(el => el.src.startsWith('blob:')));

  const plays = await song.evaluate(el => el.play().then(() => true, () => false));

  if (plays) {
    await down();
    await waitFor('the picture let go of again', 10, async () => await photo.count() === 0);
    check('one being played stays', await song.evaluate(el => el.src.startsWith('blob:') && !el.paused));
    await song.evaluate(el => el.pause());
    await up();
    await down();
    await waitFor('the picture let go of once more', 10, async () => await photo.count() === 0);
    check('one stopped halfway stays too', await song.evaluate(el => el.currentTime > 0 && el.src !== ''));
    await song.evaluate((el) => {
      el.currentTime = 19.8;

      return el.play();
    });
    await waitFor('let go of once it ended', 10, () => song.evaluate(el => !el.src));
    check('ended, it is let go of', await song.evaluate(el => !el.src));
  } else {
    note(`${name} plays no sound here`);
  }

  await browser.close();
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
};

const fileNamed = (page, key, name) => page.evaluate(async ([chat, wanted]) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().chat[chat]?.messages?.find(m => m.name === wanted);
}, [key, name]);

// Looks at the list and a file's place in every frame drawn: how far from its end the list ever was (`end`), and each
// size the place had (`sizes`), from when it was first there. Through an IntersectionObserver, which measures a frame
// as it is drawn: a frame's own callback comes before the list is put back at its end, which is never seen.
const watch = (page, name) => page.evaluate((wanted) => {
  const region = document.querySelector('[role="region"]');
  const seen = { end: 0, sizes: [], on: true };

  const look = () => {
    const bubbles = [...region.querySelectorAll('[data-id]')].filter(el => el.textContent.includes(wanted));
    const place = bubbles[0]?.querySelector('[data-player], [class*="_media_"]');
    const last = [...region.querySelectorAll(':scope > section')].at(-1);
    const room = parseFloat(getComputedStyle(region).paddingBottom);

    const drawn = new IntersectionObserver((entries) => {
      drawn.disconnect();

      const end = entries.find(entry => entry.target === last);
      const box = entries.find(entry => entry.target === place)?.boundingClientRect;
      const size = box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'none';

      seen.end = Math.max(seen.end, Math.round(end.boundingClientRect.bottom + room - end.rootBounds.bottom));

      if (bubbles.length && seen.sizes.at(-1) !== size) {
        seen.sizes.push(size);
      }
    }, { root: region });

    drawn.observe(last);

    if (place) {
      drawn.observe(place);
    }

    if (seen.on) {
      requestAnimationFrame(look);
    }
  };

  window.watched = seen;
  requestAnimationFrame(look);
}, name);

const watched = page => page.evaluate(() => {
  window.watched.on = false;

  return window.watched;
});

// Sends a picture of `width` by `height` (a striped one), or a video as wide where the browser can record one, through
// the app's own sending, or a drawing (`svg`) that says it is as big. `sent`: what goes instead of its real size (null:
// none).
const send = (page, name, width, height, { key = 'manual', video, svg, sent, caption } = {}) => page.evaluate(
  async (a) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
    const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
    const session = sessions.get(a.key);
    const canvas = document.createElement('canvas');

    canvas.width = a.svg ? 0 : a.width;
    canvas.height = a.svg ? 0 : a.height;

    const g = canvas.getContext('2d');

    const draw = (shift) => {
      for (let i = 0; i < 12; i += 1) {
        g.fillStyle = `hsl(${i * 30 + shift} 60% 55%)`;
        g.fillRect((i % 4) * a.width / 4, Math.floor(i / 4) * a.height / 3, a.width / 4, a.height / 3);
      }
    };

    draw(0);

    let blob;

    if (a.svg) {
      const size = `width="${a.width}" height="${a.height}"`;

      blob = new Blob(
        [`<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect ${size} fill="teal"/></svg>`],
        { type: 'image/svg+xml' },
      );
    } else if (a.video) {
      const recorder = new MediaRecorder(canvas.captureStream(20));
      const parts = [];

      recorder.ondataavailable = e => parts.push(e.data);
      recorder.start(100);

      for (let i = 0; i < 12; i += 1) {
        draw(i * 9);
        await new Promise((resolve) => {
          setTimeout(resolve, 60);
        });
      }

      await new Promise((resolve) => {
        recorder.onstop = resolve;
        recorder.stop();
      });
      blob = new Blob(parts, { type: recorder.mimeType.split(';')[0] });
    } else {
      blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, 'image/png');
      });
    }

    // What another version, or a cheating app, would say of its size.
    if (a.sent !== undefined && session) {
      const { channel } = session;
      const { send: really } = channel;

      channel.send = (data) => {
        really.call(channel, typeof data !== 'string' || !data.includes('"frame":')
          ? data
          : data.replace(/,"frame":\{[^}]*\}/, a.sent ? `,"frame":${JSON.stringify(a.sent)}` : ''));
      };
      await store.dispatch(sendFiles(a.key, [new File([blob], a.name, { type: blob.type })], { caption: a.caption }));
      await new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
      channel.send = really;
    } else {
      await store.dispatch(sendFiles(a.key, [new File([blob], a.name, { type: blob.type })], { caption: a.caption }));
    }
  },
  { name, width, height, key, video, svg, sent, caption },
);

const texts = (page, key, count) => page.evaluate(async ([chat, n]) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

  for (let i = 0; i < n; i += 1) {
    // The dot: "text 2" beside its time, 9:26, would read as "text 29".
    store.dispatch(sendMessage(chat, `text ${i}.`));
  }
}, [key, count]);

const DONE = 1;

const shownSize = (page, name) => bubble(page, name).last().locator('img, video').evaluate((el) => {
  const box = el.getBoundingClientRect();

  return { width: Math.round(box.width), height: Math.round(box.height) };
}).catch(() => null);

const pair = async (typeA, typeB) => {
  const label = `${typeA.name()} and ${typeB.name()}`;

  section(`${label}: a picture's place`);

  const a = await start(typeA);
  const b = await start(typeB, { viewport: { width: 390, height: 700 } });

  try {
    await connect(a.page, b.page);
    await texts(a.page, 'manual', 30);
    await bubble(b.page, 'text 29.').waitFor();

    // Sent and seen on both sides: its size, and the list's end the whole time.
    const sentOver = async (name, width, height, options, grows = false) => {
      await watch(a.page, name);
      await watch(b.page, name);
      await send(a.page, name, width, height, options);
      await waitFor(`${name} there`, 20, async () => (await fileNamed(b.page, 'manual', name))?.status === DONE);
      await waitFor(`${name} shown`, 10, async () => Boolean((await shownSize(b.page, name))?.height));
      await pause(500);

      const [ours, theirs] = [await watched(a.page), await watched(b.page)];
      const frame = (await fileNamed(b.page, 'manual', name)).frame;

      check(`${name}: its size is known on both sides`, frame?.width === width && frame.height === height
      && (await fileNamed(a.page, 'manual', name)).frame?.width === width);
      check(`${name}: ours has its place at once (${ours.sizes.join(' ')})`, ours.sizes.length === 1);
      check(
        grows
          ? `${name}: theirs takes its real place once shown (${theirs.sizes.join(' ')})`
          : `${name}: theirs has its place before it comes (${theirs.sizes.join(' ')})`,
        grows ? theirs.sizes.length > 1 : theirs.sizes.length === 1 && theirs.sizes[0] !== 'none',
      );
      check(`${name}: both lists stay at their end (${ours.end}, ${theirs.end} px)`, ours.end < 2 && theirs.end < 2);

      return shownSize(b.page, name);
    };

    const near = (box, width, height) => box && Math.abs(box.width - width) <= 1 && Math.abs(box.height - height) <= 1;

    // The bubble is 80% of the list without its sides, without the bubble's own.
    const room = await b.page.evaluate(() => {
      const bubbleBox = document.querySelector('[data-id] [class*="_bubble_"]');
      const row = document.querySelector('[data-id]').parentElement;
      const sides = getComputedStyle(row);
      const own = getComputedStyle(bubbleBox);

      return (row.clientWidth - parseFloat(sides.paddingLeft) - parseFloat(sides.paddingRight)) * 0.8
        - parseFloat(own.paddingLeft) - parseFloat(own.paddingRight) - 2;
    });
    const wide = await sentOver('wide.png', 1600, 1200);

    check(`its shape kept, as wide as the bubble (${JSON.stringify(wide)})`, near(wide, room, room * 0.75));

    const caption = await sentOver('words.png', 640, 1280, { caption: 'With words\nunder it' });

    check(`a high one no higher than 320 px (${JSON.stringify(caption)})`, near(caption, 160, 320));

    const small = await sentOver('small.png', 60, 50);

    check('a small one as big as it is', near(small, 60, 50));

    const tall = await sentOver('tall.png', 60, 6000);

    check('a very tall one still something to tap', near(tall, 44, 320));

    const flat = await sentOver('flat.png', 6000, 60);

    check('a very wide one too', near(flat, room, 44));

    const recorded = await a.page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream === 'function'
      && typeof MediaRecorder === 'function');

    if (recorded && typeA === chromium && typeB === chromium) {
      const film = await sentOver('film.webm', 640, 360, { video: true });

      check('a video too', near(film, room, room * 360 / 640));
    }

    const none = await sentOver('none.png', 1600, 1200, { sent: null }, true);

    check('one sent without its size shows right', near(none, room, room * 0.75));

    const lied = await sentOver('lied.png', 1600, 1200, { sent: { width: 10, height: 60000 } }, true);

    check('one sent with a wrong size shows right', near(lied, room, room * 0.75));

    const odd = await sentOver('odd.png', 1600, 1200, { sent: { width: 1e9, height: -4 } }, true);

    check('one sent with an impossible size arrives and shows right', near(odd, room, room * 0.75));

    // One that says an absurd size of itself is only shown: nothing of it is kept (a backup would refuse it).
    await send(a.page, 'huge.svg', 200_000, 100_000, { svg: true });
    await waitFor('huge.svg shown', 20, async () => Boolean((await shownSize(b.page, 'huge.svg'))?.height));
    await pause(300);
    check(
      'an absurdly big drawing is shown, its size not kept',
      (await shownSize(b.page, 'huge.svg')).width <= room + 1
      && !(await fileNamed(a.page, 'manual', 'huge.svg')).frame
      && !(await fileNamed(b.page, 'manual', 'huge.svg')).frame,
    );
    check('and the list is still at its end', (await where(b.page)).end < 2);

    // Scrolled up, what grows at the end leaves the reader where they are.
    await list(b.page).evaluate((el) => {
      el.scrollTop -= 400;
    });
    await pause(200);

    const before = await list(b.page).evaluate(el => el.scrollTop);

    await b.page.evaluate(() => {
      document.querySelector('[role="region"] section:last-of-type').style.paddingBottom = '200px';
    });
    await pause(200);
    check('scrolled up, the list stays where it is', await list(b.page).evaluate(el => el.scrollTop) === before);
    await b.page.evaluate(() => {
      document.querySelector('[role="region"] section:last-of-type').style.paddingBottom = '';
    });
    await list(b.page).evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await pause(200);

    // The field on more lines takes some of the list's height.
    await b.page.locator('form textarea').fill('one\ntwo\nthree\nfour');
    await pause(300);
    check('at its end, it stays there while the message field grows', (await where(b.page)).end < 2);
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// Pictures of many shapes at the end of a chat, saved, then the chat opened after a reload.
const drawn = async (type, device, options) => {
  const name = `${type.name()}-${device}`;

  section(`Drawn: ${name}`);

  const { browser, page } = await start(type, options);

  try {
    await texts(page, 'notes', 12);

    const shapes = [
      ['harbour.png', 1600, 1200, { caption: 'The harbour in the morning' }],
      ['tower.png', 900, 1600, {}],
      ['icon.png', 48, 48, {}],
      ['receipt.png', 120, 5000, {}],
      ['horizon.png', 5000, 400, { caption: 'All of it' }],
      ['last.png', 1200, 1200, {}],
    ];

    for (const [file, width, height, extra] of shapes) {
      await send(page, file, width, height, { key: 'notes', ...extra });
    }

    // As one saved before sizes were kept.
    await page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { frameSeen } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
      const messages = store.getState().chat.notes?.messages;

      for (const file of ['tower.png', 'icon.png', 'receipt.png', 'horizon.png', 'last.png']) {
        store.dispatch(frameSeen({ key: 'notes', id: messages.find(m => m.name === file).id, frame: undefined }));
      }
    });
    await waitFor('files saved', 20, () => saved(page));
    await reload(page);

    const sizeOf = async file => (await fileNamed(page, 'notes', file))?.frame;

    check('sizes are kept after a reload', (await sizeOf('harbour.png'))?.width === 1600);
    check('one saved without has none yet', await sizeOf('last.png') === undefined);
    await page.getByText('Notes', { exact: true }).first().click();
    await waitFor('the last picture shown', 15, () => bubble(page, 'last.png').locator('img')
      .evaluate(img => img.complete && img.naturalWidth > 0).catch(() => false));
    await waitFor('its size known', 5, async () => (await sizeOf('last.png'))?.width === 1200);
    await pause(500);

    const { end } = await where(page);

    check(`the chat opens at its end (${end} px from it)`, end < 2);
    check('the picture saved without its size has it now', (await sizeOf('last.png'))?.height === 1200);
    check(
      'nothing is wider than the screen',
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    );
    await shot(page, `${name}-end`);

    // Up through the others: what is on screen doesn't move as the ones above are read.
    const moved = await list(page).evaluate(async (el) => {
      let most = 0;

      const next = ms => new Promise((resolve) => {
        setTimeout(resolve, ms);
      });

      while (el.scrollTop > 0) {
        el.scrollTop -= 250;

        const view = el.getBoundingClientRect();
        const first = [...el.querySelectorAll('[data-id]')].find(m => m.getBoundingClientRect().bottom > view.top + 40);
        const { top } = first.getBoundingClientRect();

        await next(200);

        most = Math.max(most, Math.abs(first.getBoundingClientRect().top - top));
      }

      return Math.round(most);
    });

    check(`scrolling up, what is on screen stays, also past one saved without its size (${moved} px)`, moved < 2);
    await bubble(page, 'harbour.png').scrollIntoViewIfNeeded();
    await waitFor('the first picture shown', 10, () => bubble(page, 'harbour.png').locator('img')
      .evaluate(img => img.complete && img.naturalWidth > 0).catch(() => false));
    await pause(200);
    await shot(page, `${name}-start`);
  } finally {
    await browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

// Firefox has no phone mode here: only the size and the touch.
const PHONES = {
  chromium: devices['Pixel 7'],
  firefox: { ...devices['Pixel 7'], isMobile: false },
  webkit: devices['iPhone 13'],
};

const drawnIn = async (type) => {
  await drawn(type, 'phone', PHONES[type.name()]);
  await drawn(type, 'computer', { viewport: { width: 1100, height: 760 } });
};

await runParts({
  'read chromium': () => files(chromium),
  'read firefox': () => files(firefox),
  'read webkit': () => files(webkit),
  'pair chromium': () => pair(chromium, chromium),
  'pair webkit': () => pair(chromium, webkit),
  'drawn chromium': () => drawnIn(chromium),
  'drawn firefox': () => drawnIn(firefox),
  'drawn webkit': () => drawnIn(webkit),
});
