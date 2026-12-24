// The browser's own code reader (Chrome on Android and Mac; not in TypeScript's types yet).
type CodeDetector = { detect: (picture: HTMLCanvasElement) => Promise<{ rawValue: string }[]> };
type CodeDetectorClass = {
  new (options: { formats: string[] }): CodeDetector;
  getSupportedFormats: () => Promise<string[]>;
};

export type QrReader = (canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) => Promise<string | null>;

const QR = 'qr_code';

const browserReader = async (): Promise<CodeDetector | null> => {
  const { BarcodeDetector } = globalThis as { BarcodeDetector?: CodeDetectorClass };
  const formats = await BarcodeDetector?.getSupportedFormats().catch((): string[] => []);

  return BarcodeDetector && formats?.includes(QR) ? new BarcodeDetector({ formats: [QR] }) : null;
};

// Ours (jsQR), downloaded only when it is needed.
const ourReader = async (): Promise<QrReader> => {
  const { default: jsQR } = await import('jsqr');

  return (canvas, context) => {
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);

    return Promise.resolve(jsQR(data, width, height)?.data || null);
  };
};

// What reads a QR code from a picture: the browser's own reader where it has one for QR codes, away from the page's own
// work; else, or once it fails (some phones have it without the system service it needs), ours.
export const loadQrReader = async (): Promise<QrReader> => {
  const detector = await browserReader();

  if (!detector) {
    return ourReader();
  }

  let ours: Promise<QrReader> | null = null;

  return async (canvas, context) => {
    if (!ours) {
      try {
        const codes = await detector.detect(canvas);

        return codes.find(({ rawValue }) => rawValue)?.rawValue ?? null;
      } catch (err) {
        console.warn('The browser\'s code reader failed: ours is used', err);
        ours = ourReader();
      }
    }

    return (await ours)(canvas, context);
  };
};
