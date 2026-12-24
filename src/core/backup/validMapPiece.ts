import { AppError } from '../i18n/AppError.ts';
import { DAMAGED, MAX_UNZIPPED_BYTES } from './config.ts';
import type { MapPieceRecord } from './types.ts';

// A map piece's name or build longer than this is not from this app.
const MAX_TEXT = 256;

// A map piece's record, checked: anything else means a damaged file.
export const validMapPiece = (record: MapPieceRecord): MapPieceRecord => {
  const { name, build, seen, size, keep } = record;

  if (typeof name !== 'string' || !name || name.length > MAX_TEXT || typeof build !== 'string'
    || build.length > MAX_TEXT || !Number.isFinite(seen) || !Number.isSafeInteger(size) || size < 0
    || size > MAX_UNZIPPED_BYTES || (keep !== undefined && typeof keep !== 'boolean')) {
    throw new AppError(DAMAGED);
  }

  return record;
};
