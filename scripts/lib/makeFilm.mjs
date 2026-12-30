import { chromium } from 'playwright';
import { filmPage } from './filmPage.mjs';

// A film to play: a sun that crosses the sky while the sky's colour goes once around (its hue in degrees is the share
// of the film that has passed), with the second written on it and a soft sound, higher with every minute. An MP4 of any
// shape, for any browser.
export const makeFilm = async (name, { width = 640, height = 360, seconds = 30 } = {}) => {
  const browser = await chromium.launch();
  const page = await filmPage(browser);
  const base64 = await page.evaluate(async ({ width, height, seconds }) => {
    const {
      AudioBufferSource,
      BufferTarget,
      CanvasSource,
      Mp4OutputFormat,
      Output,
      Quality,
      canEncodeAudio,
    } = await import('/film/library.mjs');
    const FPS = 10;
    const RATE = 48_000;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
    const pictures = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: 800_000 }) });
    // Little: the tests' WebKit can't play a film of more than 2 MB from the page's memory.
    const quality = new Quality({ bitrate: 32_000 });
    const sound = new AudioBufferSource({ codec: await canEncodeAudio('aac', { quality }) ? 'aac' : 'opus', quality });
    const size = Math.min(width, height);

    output.addVideoTrack(pictures);
    output.addAudioTrack(sound);
    await output.start();

    for (let i = 0; i < seconds * FPS; i += 1) {
      const part = i / (seconds * FPS);

      context.fillStyle = `hsl(${part * 360} 60% 45%)`;
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#ffe9a8';
      context.beginPath();
      context.arc(width * (0.1 + 0.8 * part), height * (0.6 - 0.35 * Math.sin(part * Math.PI)), size / 9, 0, 7);
      context.fill();
      context.fillStyle = `hsl(${part * 360} 45% 22%)`;
      context.beginPath();
      context.moveTo(0, height);

      for (let x = 0; x <= width; x += 4) {
        context.lineTo(x, height * 0.72 + Math.sin(x / size * 5) * size / 14 + Math.sin(x / size * 11) * size / 40);
      }

      context.lineTo(width, height);
      context.fill();
      context.fillStyle = '#ffffff';
      context.font = `600 ${size / 8}px sans-serif`;
      context.fillText(String(Math.floor(i / FPS)), size / 16, size / 7);
      await pictures.add(i / FPS, 1 / FPS);
    }

    const heard = new AudioBuffer({ length: seconds * RATE, numberOfChannels: 1, sampleRate: RATE });

    heard.getChannelData(0).forEach((_, i, all) => {
      all[i] = Math.sin(i * (330 + 100 * Math.floor(i / RATE / 60)) * 2 * Math.PI / RATE) / 20;
    });
    await sound.add(heard);
    await output.finalize();

    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([output.target.buffer]));
    });
  }, { width, height, seconds }).finally(() => browser.close());

  return { name, mimeType: 'video/mp4', buffer: Buffer.from(base64, 'base64') };
};
