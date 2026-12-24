import { chromium } from 'playwright';
import { newContext } from '../newContext.mjs';
import { report } from '../report.mjs';
import { APP_URL } from './address.mjs';

// A camera (or `cameras` of them) and a microphone made up by Chromium, allowed without asking.
const fakeMedia = cameras => [
  '--use-fake-ui-for-media-stream',
  `--use-fake-device-for-media-stream${cameras > 1 ? `=device-count=${cameras}` : ''}`,
  '--autoplay-policy=no-user-gesture-required',
];

// Browsers hide their addresses behind .local names, which other browsers can't look up in a container.
const launchOptions = (type, media, more) => (type === chromium
  ? {
      ...more,
      args: [
        '--disable-features=WebRtcHideLocalIpsWithMdns',
        ...(media ? fakeMedia(Number(media)) : []),
        ...more.args ?? [],
      ],
    }
  : { firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false }, ...more });

// Opens the app in a browser of its own. `name`: for its errors in the output. Options besides Playwright's own for the
// window: `device` (a size, or one of Playwright's phones), `media` (a made-up camera and microphone, only in Chromium:
// true, or how many cameras), `launch` (more for starting the browser), `ready` (called with the window before anything
// is opened in it), `url` (another address than the shared build's).
export const openApp = async (type, name, { device, media, launch = {}, ready, url = APP_URL, ...options } = {}) => {
  const browser = await type.launch(launchOptions(type, media, launch));
  const context = await newContext(browser, {
    // Without animations nothing is caught half-way, and nothing waits for them. A test about them asks for
    // 'no-preference'.
    reducedMotion: 'reduce',
    ...(device?.width ? { viewport: device } : device),
    ...options,
    ...(media && type === chromium ? { permissions: ['microphone', 'camera', ...options.permissions ?? []] } : {}),
  });

  await ready?.(context);

  const page = await context.newPage();

  page.on('pageerror', err => report.note(`[${name} error] ${err.message}`));
  await page.goto(url);

  return { browser, context, page };
};
