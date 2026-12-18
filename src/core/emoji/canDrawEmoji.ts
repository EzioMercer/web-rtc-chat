// The size the test draws at, in CSS pixels: big enough to see colour, small enough to read back quickly.
const SIZE = 24;
// The app's own font (src/styles/global.css), so the test draws with what the page draws with.
const FONT = `${SIZE}px system-ui, -apple-system, "Segoe UI", sans-serif`;

let context: CanvasRenderingContext2D | null | undefined;

const draw = () => {
  if (context === undefined) {
    const canvas = document.createElement('canvas');

    canvas.width = SIZE * 3;
    canvas.height = SIZE * 2;
    context = canvas.getContext('2d', { willReadFrequently: true });
  }

  return context;
};

// Whether some of what was drawn is in colour: an emoji the device can't draw comes out as a grey box or plain
// letters (a flag on Windows: "AZ").
const coloured = (pixels: Uint8ClampedArray) => {
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];

    if (a > 0 && Math.max(r, g, b) - Math.min(r, g, b) > 40) {
      return true;
    }
  }

  return false;
};

// Whether this device draws an emoji as one picture: in colour, and no wider than one (an emoji built from others
// that the device doesn't know comes out as those others side by side). Drawn once on a hidden canvas; true where
// it can't be checked.
export const canDrawEmoji = (emoji: string) => {
  const canvas = draw();

  if (!canvas) {
    return true;
  }

  canvas.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
  canvas.font = FONT;
  canvas.textBaseline = 'top';
  canvas.fillStyle = '#000';

  if (canvas.measureText(emoji).width > SIZE * 1.8) {
    return false;
  }

  canvas.fillText(emoji, 0, SIZE / 4);

  return coloured(canvas.getImageData(0, 0, canvas.canvas.width, canvas.canvas.height).data);
};
