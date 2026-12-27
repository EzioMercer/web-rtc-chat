// A photo as a phone makes it, for the Send files window: big, with noise in it so it isn't small, red on its left half
// and blue on its right (as its pixels lie in the file). A JPEG says which way to turn it (`turned`: a quarter, so its
// left is on top) and where it was taken. A PNG can have a see-through corner (`hole`), or say that it moves (`moves`).

const word = value => [value >> 8, value & 255];

const long = value => [...word(value >>> 16), ...word(value & 0xffff)];

// Tags of an EXIF part (big-endian): number, type, count, value or where it is.
const tag = (number, type, count, value) => [...word(number), ...word(type), ...long(count), ...value];

const TURNED = 0x0112;
const PLACE = 0x8825;
const QUARTER = 6;

// Where the parts are, counted from the start of the header.
const PLACE_AT = 38;
const NUMBERS_AT = 92;

const degrees = value => [...long(value), ...long(1), ...long(24), ...long(1), ...long(35), ...long(1)];

// 40° 24' 35" N, 49° 24' 35" E.
const exif = turned => [
  ...Buffer.from('MM'),
  ...word(42),
  ...long(8),
  ...word(2),
  ...tag(TURNED, 3, 1, [...word(turned ? QUARTER : 1), 0, 0]),
  ...tag(PLACE, 4, 1, long(PLACE_AT)),
  ...long(0),
  ...word(4),
  ...tag(1, 2, 2, [...Buffer.from('N'), 0, 0, 0]),
  ...tag(2, 5, 3, long(NUMBERS_AT)),
  ...tag(3, 2, 2, [...Buffer.from('E'), 0, 0, 0]),
  ...tag(4, 5, 3, long(NUMBERS_AT + 24)),
  ...long(0),
  ...degrees(40),
  ...degrees(49),
];

// After the JPEG's first two bytes.
const withExif = (jpeg, turned) => {
  const part = [...Buffer.from('Exif'), 0, 0, ...exif(turned)];

  return Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe1, ...word(part.length + 2), ...part]),
    jpeg.subarray(2),
  ]);
};

// After the PNG's header: "this many pictures, for ever". Its checksum isn't right: only we look at it.
const withMoves = png => Buffer.concat([
  png.subarray(0, 33),
  Buffer.from([...long(8), ...Buffer.from('acTL'), ...long(2), ...long(0), ...long(0)]),
  png.subarray(33),
]);

export const makePhoto = async (page, name, { width = 2400, height = 1800, turned, hole, moves } = {}) => {
  const mimeType = name.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const base64 = await page.evaluate(async ({ width, height, hole, type }) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    // Noise that never repeats, on the lower part: no browser makes a small file of it.
    const noise = new OffscreenCanvas(width, 400);
    const dots = new ImageData(width, 400);
    let last = 1;

    context.fillStyle = '#d02020';
    context.fillRect(0, 0, width / 2, height);
    context.fillStyle = '#2020d0';
    context.fillRect(width / 2, 0, width / 2, height);

    for (let i = 0; i < dots.data.length; i += 1) {
      last = Math.imul(last, 48271) >>> 0;
      dots.data[i] = i % 4 === 3 ? 60 : last >>> 24;
    }

    noise.getContext('2d').putImageData(dots, 0, 0);

    for (let y = height - 400; y > height / 2; y -= 400) {
      context.drawImage(noise, 0, y);
    }

    if (hole) {
      context.clearRect(0, 0, width / 4, height / 4);
    }

    const blob = await canvas.convertToBlob({ type, quality: 0.95 });

    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
  }, { width, height, hole, type: mimeType });
  const bytes = Buffer.from(base64, 'base64');

  return {
    name,
    mimeType,
    buffer: mimeType === 'image/jpeg' ? withExif(bytes, turned) : moves ? withMoves(bytes) : bytes,
  };
};
