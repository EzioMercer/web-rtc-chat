// Scanning an invite's QR code with the camera, in Chromium, Firefox and WebKit: the code of a real invite, made by
// the app on another page, is held in front of a big (1920 x 1080) and an upright (1080 x 1920) camera (a canvas's
// stream in place of the camera) and opened; only the square shown is looked through, at most 640 px of it; a code
// that isn't an invite says so; the browser's own code reader is used where it reads QR codes, ours once it fails;
// closing the window stops the camera.
//   npm run e2e -- qr [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import QRCode from 'qrcode';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];

const { section } = report;

const check = (what, ok) => report.check(ok, what);

const start = async (page) => {
  await page.goto(APP_URL, { timeout: 60000 });
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 60000 });
};

// The code's squares, row by row: which are dark.
const codeOf = (text) => {
  const { data, size } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;

  return Array.from({ length: size }, (_, row) => Array.from(data.subarray(row * size, (row + 1) * size), Boolean));
};

// The camera: `text` as a code on a canvas of width x height, `share` of its shorter side wide. `reader`: the
// browser's own code reader ('reads', 'fails'), or none.
const fakeCamera = (page, camera) => page.addInitScript(({ width, height, share, text, code, reader }) => {
  window.__sizes = [];
  window.__asked = 0;

  const getImageData = CanvasRenderingContext2D.prototype.getImageData;

  CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h, ...rest) {
    window.__sizes.push([w, h]);

    return getImageData.call(this, x, y, w, h, ...rest);
  };

  if (reader) {
    window.BarcodeDetector = class {
      static getSupportedFormats = () => Promise.resolve(['ean_13', 'qr_code']);

      detect = (canvas) => {
        window.__asked += 1;
        window.__sizes.push([canvas.width, canvas.height]);

        return reader === 'fails'
          ? Promise.reject(new Error('Service unavailable'))
          : Promise.resolve([{ rawValue: text }]);
      };
    };
  } else {
    delete window.BarcodeDetector;
  }

  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      ...navigator.mediaDevices,
      getUserMedia: async () => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const side = Math.min(width, height) * share;
        const cell = side / code.length;

        canvas.width = width;
        canvas.height = height;

        // Drawn again and again, slightly turned, as a hand holds it.
        const draw = () => {
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.fillStyle = '#b8b0a4';
          context.fillRect(0, 0, width, height);

          // Nothing held in front of it.
          if (window.__noCode) {
            return;
          }

          context.translate(width / 2, height / 2);
          context.rotate(0.08 + Math.sin(performance.now() / 400) * 0.03);
          context.fillStyle = '#f4f4f0';
          context.fillRect(-side / 2 - cell * 3, -side / 2 - cell * 3, side + cell * 6, side + cell * 6);
          context.fillStyle = '#20201c';

          code.forEach((cells, row) => cells.forEach((dark, col) => {
            if (dark) {
              context.fillRect(-side / 2 + col * cell, -side / 2 + row * cell, cell + 0.5, cell + 0.5);
            }
          }));
        };

        draw();

        setInterval(draw, 60);

        const stream = canvas.captureStream(15);

        // Kept, to see that it is stopped.
        [window.__track] = stream.getTracks();

        return stream;
      },
    },
  });
}, { ...camera, code: codeOf(camera.text) });

const openScanner = async (page) => {
  await page.getByRole('button', { name: 'Add contact' }).click();
  await page.getByText('I have an invite', { exact: true }).click();
  await page.getByRole('button', { name: 'Scan their QR code' }).click();
};

// Whether the camera asked for last is off, or soon is: the scanner closes a moment after it found a code.
const cameraOff = page => page.waitForFunction(() => window.__track.readyState === 'ended', null, { timeout: 5000 })
  .then(() => true, () => false);

const invites = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().invites;
});

// Whether `is` (called with the invites state) becomes true within 15 seconds. Asked again and again from here:
// page.waitForFunction takes an async function's promise for a yes.
const until = async (page, is) => {
  for (let i = 0; i < 75; i += 1) {
    if (is(await invites(page))) {
      return true;
    }

    await page.waitForTimeout(200);
  }

  return false;
};

const run = async (name, type) => {
  section(name);

  const browser = await type.launch();
  const inviter = await browser.newPage();

  // A real invite, as the inviter's code shows it.
  await start(inviter);
  await inviter.getByRole('button', { name: 'Add contact' }).click();

  const link = await inviter.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');

    for (let i = 0; i < 100; i += 1) {
      const { mine } = store.getState().invites;

      if (mine) {
        return mine.link;
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return null;
  });

  check('the inviter has a link', link !== null);

  const { c: commitment } = JSON.parse(Buffer.from(link.split('#invite=')[1], 'base64url').toString());

  const cameras = [
    { what: 'a wide 1080p camera', width: 1920, height: 1080, share: 0.6 },
    { what: 'an upright 1080p camera, the code smaller', width: 1080, height: 1920, share: 0.45 },
    { what: 'a 640 x 480 camera', width: 640, height: 480, share: 0.7 },
    { what: 'the browser\'s own reader', width: 1920, height: 1080, share: 0.6, reader: 'reads' },
    { what: 'the browser\'s own reader failing', width: 1920, height: 1080, share: 0.6, reader: 'fails' },
  ];

  for (const { what, ...camera } of cameras) {
    const context = await browser.newContext({ viewport: { width: 420, height: 800 } });
    const page = await context.newPage();

    await fakeCamera(page, { ...camera, text: link });
    await start(page);
    await openScanner(page);

    const found = await until(page, ({ received }) => received?.commitment === commitment);

    if (SHOTS) {
      await page.screenshot({ path: `${SHOTS}/${name}-${camera.width}-${camera.reader ?? 'ours'}.png` });
    }

    const stopped = await cameraOff(page);

    const { sizes, asked } = await page.evaluate(() => ({ sizes: window.__sizes, asked: window.__asked }));
    const most = Math.min(640, camera.width, camera.height);

    check(`${what}: the invite is opened`, found);
    check(
      `${what}: only a square of at most 640 px is looked through (${JSON.stringify(sizes[0])})`,
      sizes.length > 0 && sizes.every(([w, h]) => w === most && h === most),
    );
    check(`${what}: the camera is off after`, stopped);

    if (camera.reader) {
      check(`${what}: asked${camera.reader === 'fails' ? ' once, then ours' : ''}`, asked === 1);
    }

    await context.close();
  }

  // Not an invite: said, and the camera stops.
  const context = await browser.newContext({ viewport: { width: 420, height: 800 } });
  const page = await context.newPage();

  await fakeCamera(page, { width: 1280, height: 720, share: 0.5, text: 'https://example.com/menu' });
  await start(page);
  await openScanner(page);
  check(
    'a code that is no invite says so',
    await until(page, ({ error }) => error?.key === 'invite.notLink'),
  );
  check('and can be scanned again', await page.getByRole('button', { name: 'Scan their QR code' }).isVisible());

  // With no code in sight: the scanner would read the same one again and close by itself.
  await page.evaluate(() => {
    window.__noCode = true;
  });
  await page.getByRole('button', { name: 'Scan their QR code' }).click();
  await page.waitForFunction(() => document.querySelector('video')?.srcObject);
  check('the camera is on until the window is closed', await page.evaluate(() => window.__track.readyState === 'live'));
  await page.keyboard.press('Escape');
  check('closing the window stops the camera', await cameraOff(page));
  check('nothing was received', (await invites(page)).received === null);
  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await runParts({
  chromium: () => run('chromium', chromium),
  firefox: () => run('firefox', firefox),
  webkit: () => run('webkit', webkit),
});
