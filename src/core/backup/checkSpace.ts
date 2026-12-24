import { isSaving } from '../history/isSaving.ts';
import { AppError } from '../i18n/AppError.ts';
import { storageUsage } from '../storage/storageUsage.ts';

// Room to spare beyond what is restored: storage needs a little more than the bytes themselves.
const SPACE_MARGIN = 1.1;

// Throws `restore.noSpace` when this device clearly has no room for `bytes` more. A browser that doesn't tell goes on:
// a restore that finds the device full changes nothing, or stops with the files that came.
export const checkSpace = async (bytes: number) => {
  const space = isSaving() ? await storageUsage() : null;
  const needed = Math.ceil(bytes * SPACE_MARGIN);

  if (space && space.free < needed) {
    throw new AppError('restore.noSpace', { size: { bytes: needed - space.free } });
  }
};
