import type { Map as MapLibreMap } from 'maplibre-gl';
import { STREET_ZOOM } from '../../../core/map/config.ts';
import { tileAt } from '../../../core/map/tileAt.ts';

// The map pieces the screen shows now: its level (closer zooms enlarge the street level's pieces) and every piece
// that level has inside the screen, `extra` more on each side.
export const screenPieces = (map: MapLibreMap, extra = { x: 0, y: 0 }) => {
  const z = Math.max(0, Math.min(STREET_ZOOM, Math.floor(map.getZoom())));
  const bounds = map.getBounds();
  const count = 2 ** z;
  const topLeft = tileAt(bounds.getNorth(), bounds.getWest(), z);
  const bottomRight = tileAt(bounds.getSouth(), bounds.getEast(), z);
  // Across the date line the west edge is east of the east edge: go round.
  const width = Math.min(count, ((bottomRight.x - topLeft.x + count) % count) + 1);
  const pieces: { z: number; x: number; y: number }[] = [];

  for (let dx = -Math.max(0, -extra.x); dx < width + Math.max(0, extra.x); dx += 1) {
    for (let y = topLeft.y - Math.max(0, -extra.y); y <= bottomRight.y + Math.max(0, extra.y); y += 1) {
      if (y >= 0 && y < count) {
        pieces.push({ z, x: (((topLeft.x + dx) % count) + count) % count, y });
      }
    }
  }

  return { z, pieces };
};
