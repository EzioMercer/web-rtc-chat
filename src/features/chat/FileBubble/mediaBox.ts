import type { CSSProperties } from 'react';
import type { Frame } from '../../../core/chat/types.ts';
import { MEDIA_HEIGHT, MEDIA_LEAST } from '../config.ts';

// The box a picture or video is drawn in: as big as it is (see Frame), but no higher than MEDIA_HEIGHT and no wider
// than its bubble (its class's max-width), its shape kept. Known before the file is read, so nothing under it moves
// when it shows. Of one far longer than wide (or the other way round) the middle shows.
export const mediaBox = ({ width, height }: Frame): CSSProperties => ({
  width: Math.min(width, MEDIA_HEIGHT * width / height),
  aspectRatio: `${width} / ${height}`,
  minWidth: Math.min(width, MEDIA_LEAST),
  minHeight: Math.min(height, MEDIA_LEAST),
});
