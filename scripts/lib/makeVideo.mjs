import { join } from 'node:path';
import { chromium } from 'playwright';

const LIBRARY = join(import.meta.dirname, '../../node_modules/mediabunny/dist/bundles/mediabunny.min.mjs');
const PLACE = '+40.4093+049.8671/';
// Nobody answers there: only this page is asked for.
const HERE = 'http://localhost/film/';

// Browsers give their encoder only to pages like this one, not to an empty one.
const openPage = async (browser) => {
  const page = await browser.newPage();

  await page.route(`${HERE}**`, route => (route.request().url() === HERE
    ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    : route.fulfill({ contentType: 'text/javascript', path: LIBRARY })));
  await page.goto(HERE);

  return page;
};

// A video as a phone makes it, for the Send files window: 1920 × 1080, red on its left half and blue on its right, with
// something moving and a sound, filmed with the phone held upright (it says to turn it a quarter, so its left is on
// top), and with the place it was filmed at written in it. Made in a Chromium of its own, for any browser to send. As
// big as `bytes`, whatever its pictures took: the rest is empty.
export const makeVideo = async (name, { seconds = 3, bytes = 5 * 1024 * 1024 } = {}) => {
  const browser = await chromium.launch();
  const page = await openPage(browser);
  const base64 = await page.evaluate(async ({ seconds, place }) => {
    const {
      AudioBufferSource,
      BufferTarget,
      CanvasSource,
      Mp4OutputFormat,
      Output,
      Quality,
      canEncodeAudio,
    } = await import('/film/library.mjs');
    const FPS = 30;
    const canvas = new OffscreenCanvas(1920, 1080);
    const context = canvas.getContext('2d');
    const output = new Output({ format: new Mp4OutputFormat({ metadataFormat: 'udta' }), target: new BufferTarget() });
    const pictures = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: 6_000_000 }) });
    const quality = new Quality({ bitrate: 128_000 });
    const sound = new AudioBufferSource({ codec: await canEncodeAudio('aac', { quality }) ? 'aac' : 'opus', quality });

    output.addVideoTrack(pictures, { rotation: 90, name: 'Core Media Video' });
    output.addAudioTrack(sound);
    output.setMetadataTags({ comment: place });
    await output.start();

    for (let i = 0; i < seconds * FPS; i += 1) {
      context.fillStyle = '#d02020';
      context.fillRect(0, 0, 960, 1080);
      context.fillStyle = '#2020d0';
      context.fillRect(960, 0, 960, 1080);
      context.fillStyle = '#ffffff';
      context.fillRect(760 + (i * 10) % 400, 400, 100, 100);
      await pictures.add(i / FPS, 1 / FPS);
    }

    const RATE = 48_000;
    const heard = new AudioBuffer({ length: seconds * RATE, numberOfChannels: 1, sampleRate: RATE });

    heard.getChannelData(0).forEach((_, i, all) => {
      all[i] = Math.sin(i * 440 * 2 * Math.PI / RATE) / 4;
    });
    await sound.add(heard);
    await output.finalize();

    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([output.target.buffer]));
    });
  }, { seconds, place: PLACE }).finally(() => browser.close());
  const film = Buffer.from(base64, 'base64');
  const rest = Buffer.alloc(Math.max(8, bytes - film.length));

  if (!film.includes(PLACE)) {
    throw new Error('The place isn\'t in the video');
  }

  rest.writeUInt32BE(rest.length);
  rest.write('free', 4);

  return { name, mimeType: 'video/quicktime', buffer: Buffer.concat([film, rest]) };
};
