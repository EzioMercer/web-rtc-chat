// A quiet sound, 8000 bytes a second, that every browser plays.
export const makeWav = (name, { seconds = 60, hertz = 220 } = {}) => {
  const RATE = 8000;
  const length = seconds * RATE;
  const head = Buffer.alloc(44);

  head.write('RIFF', 0);
  head.writeUInt32LE(36 + length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write('data', 36);
  head.writeUInt32LE(length, 40);

  const wave = Array.from({ length }, (_, i) => 128 + Math.round(6 * Math.sin(i * hertz * 2 * Math.PI / RATE)));

  return { name, mimeType: 'audio/wav', buffer: Buffer.concat([head, Buffer.from(wave)]) };
};
