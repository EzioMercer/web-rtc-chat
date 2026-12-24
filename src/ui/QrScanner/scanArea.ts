// The longest side of a picture looked through for a code: enough for the densest invite code, and several times
// quicker than a whole camera picture (see tests/unit/qrScanner.test.ts).
export const MAX_SCAN_PX = 640;

// Which part of a camera picture is looked through, and the size it is drawn at: the square in the middle, which is
// what the scanner shows, at most MAX_SCAN_PX wide.
export const scanArea = (width: number, height: number) => {
  const side = Math.min(width, height);

  return { x: (width - side) / 2, y: (height - side) / 2, side, size: Math.min(MAX_SCAN_PX, side) };
};
