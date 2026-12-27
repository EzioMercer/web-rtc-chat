// How much of a chunk's start says its length and name.
const CHUNK_HEAD = 8;
const PNG_START = 8;
const PNG_CRC = 4;

// A WebP's flags are here in an extended one, and this one says it moves.
const WEBP_FLAGS = 20;
const WEBP_MOVES = 0x02;

// Sequences of pictures, by the kind an AVIF or HEIC names first.
const SEQUENCES = new Set(['avis', 'msf1', 'hevc', 'hevx']);

const read = async (file: Blob, from: number, length: number) => (
  new Uint8Array(await file.slice(from, from + length).arrayBuffer())
);

const word = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

// A PNG that moves says so before its first picture. Its chunks are passed over one by one, never read whole.
const isMovingPng = async (file: Blob) => {
  for (let at = PNG_START; at < file.size;) {
    const head = await read(file, at, CHUNK_HEAD);
    const name = word(head, 4);

    if (head.length < CHUNK_HEAD || name === 'IDAT') {
      return false;
    }

    if (name === 'acTL') {
      return true;
    }

    at += CHUNK_HEAD + new DataView(head.buffer).getUint32(0) + PNG_CRC;
  }

  return false;
};

// Whether a picture moves (a PNG, WebP, AVIF or HEIC can): drawn smaller, only its first picture would be left.
export const isMoving = async (file: Blob): Promise<boolean> => {
  const start = await read(file, 0, WEBP_FLAGS + 1);

  if (word(start, 1).startsWith('PNG')) {
    return isMovingPng(file);
  }

  if (word(start, 0) === 'RIFF' && word(start, 8) === 'WEBP') {
    return word(start, 12) === 'VP8X' && (start[WEBP_FLAGS] & WEBP_MOVES) !== 0;
  }

  return word(start, 4) === 'ftyp' && SEQUENCES.has(word(start, 8));
};
