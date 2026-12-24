import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bytesToB64 } from '../../src/core/crypto/bytesToB64.ts';
import { randomBytes } from '../../src/core/crypto/randomBytes.ts';
import { utf8 } from '../../src/core/crypto/utf8.ts';
import { loadQrReader } from '../../src/ui/QrScanner/loadQrReader.ts';
import { MAX_SCAN_PX, scanArea } from '../../src/ui/QrScanner/scanArea.ts';

// As long as an invite link gets (see buildInviteLink), on a site with a longer address than ours.
const secret = () => bytesToB64(randomBytes(32));

const payload = { v: 3, c: secret(), s: secret(), e: 1_790_000_000_000 };
const LINK = `https://someone-with-a-long-name.github.io/web-rtc-chat/#invite=${bytesToB64(utf8(JSON.stringify(payload)))}`;

// How far apart the noise makes two pixels of the same brightness, of 255. jsQR can't read any picture, big or small,
// where it is over 24 (its MIN_DYNAMIC_RANGE); a picture drawn smaller has less than the camera's own.
const NOISE = 20;

// How bright point (x, y) of a code is, in modules from its corner: 0 or 1; the quiet zone around it is light.
const brightness = (code: ReturnType<typeof QRCode.create>, x: number, y: number) => {
  const { size } = code.modules;
  const [col, row] = [Math.floor(x), Math.floor(y)];

  return col < 0 || row < 0 || col >= size || row >= size || !code.modules.get(row, col) ? 1 : 0;
};

// A camera's square picture, `px` wide, of a code that takes `share` of its width, held `degrees` askew: each pixel is
// the average of what falls on it (and a little around it, as a lens blurs), with noise and uneven light.
const photo = (text: string, px: number, share: number, degrees: number) => {
  const code = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const { size } = code.modules;
  const perPixel = size / (px * share);
  const [sin, cos] = [Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180)];
  const picture = new Uint8ClampedArray(px * px * 4);
  let seed = 7;

  const noise = () => {
    seed = (seed * 48271) % 2147483647;

    return (seed / 2147483647 - 0.5) * NOISE;
  };

  for (let y = 0; y < px; y += 1) {
    for (let x = 0; x < px; x += 1) {
      let sum = 0;

      for (let i = 0; i < 9; i += 1) {
        const dx = (x + ((i % 3) - 1) * 0.6 + 0.5 - px / 2) * perPixel;
        const dy = (y + (Math.floor(i / 3) - 1) * 0.6 + 0.5 - px / 2) * perPixel;

        sum += brightness(code, dx * cos - dy * sin + size / 2, dx * sin + dy * cos + size / 2);
      }

      const light = 60 + (sum / 9) * 130 + (x / px) * 40 + noise();

      picture.set([light, light, light, 255], (y * px + x) * 4);
    }
  }

  return picture;
};

describe('scanArea', () => {
  it('is the square in the middle, never bigger than needed', () => {
    expect(scanArea(1920, 1080)).toEqual({ x: 420, y: 0, side: 1080, size: MAX_SCAN_PX });
    expect(scanArea(1080, 1920)).toEqual({ x: 0, y: 420, side: 1080, size: MAX_SCAN_PX });
    // A small picture is never made bigger.
    expect(scanArea(640, 480)).toEqual({ x: 80, y: 0, side: 480, size: 480 });
  });

  it.each([
    [MAX_SCAN_PX, 0.9, 3],
    [MAX_SCAN_PX, 0.6, -8],
    [MAX_SCAN_PX, 0.45, 12],
    [480, 0.6, 5],
  ])('an invite code is read at %i px, taking %d of the picture, %i° askew', (px, share, degrees) => {
    expect(LINK.length).toBeGreaterThan(200);
    expect(jsQR(photo(LINK, px, share, degrees), px, px)?.data).toBe(LINK);
  });
});

describe('loadQrReader', () => {
  const px = 480;
  const canvas = { width: px, height: px } as HTMLCanvasElement;
  const context = {
    getImageData: () => ({ data: photo('hello', px, 0.6, 2), width: px, height: px }),
  } as unknown as CanvasRenderingContext2D;

  const browserHas = (formats: string[], detect: () => Promise<{ rawValue: string }[]>) => {
    vi.stubGlobal('BarcodeDetector', class {
      static getSupportedFormats = () => Promise.resolve(formats);
      detect = detect;
    });
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses the browser\'s reader where it reads QR codes', async () => {
    const detect = vi.fn(() => Promise.resolve([{ rawValue: 'theirs' }]));

    browserHas(['ean_13', 'qr_code'], detect);
    expect(await (await loadQrReader())(canvas, context)).toBe('theirs');
    detect.mockResolvedValue([]);
    expect(await (await loadQrReader())(canvas, context)).toBeNull();
  });

  it('uses ours where it has none, or one for other codes only', async () => {
    expect(await (await loadQrReader())(canvas, context)).toBe('hello');
    browserHas(['ean_13'], () => Promise.resolve([{ rawValue: 'theirs' }]));
    expect(await (await loadQrReader())(canvas, context)).toBe('hello');
  });

  it('uses ours from the moment the browser\'s fails', async () => {
    const detect = vi.fn(() => Promise.reject(new Error('Service unavailable')));
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    browserHas(['qr_code'], detect);

    const read = await loadQrReader();

    expect(await read(canvas, context)).toBe('hello');
    expect(await read(canvas, context)).toBe('hello');
    expect(detect).toHaveBeenCalledOnce();
    expect(warned).toHaveBeenCalledOnce();
  });
});
