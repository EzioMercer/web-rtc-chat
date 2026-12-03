import type { Map as MapLibreMap } from 'maplibre-gl';
import { STREET_ZOOM, WORLD_MAX_ZOOM } from '../../../core/map/config.ts';
import { loadPiece } from '../../../core/map/loadPiece.ts';
import { tileAt } from '../../../core/map/tileAt.ts';
import { screenPieces } from './screenPieces.ts';

const quietly = (z: number, x: number, y: number) => void loadPiece(z, x, y, undefined, true).catch(() => undefined);

// Gets a place's street pieces ready, 3 by 3 around it, and the wider piece holding it on each level up to the
// world's, so zooming out from it never waits.
export const prefetchAround = (lat: number, lng: number) => {
  const count = 2 ** STREET_ZOOM;
  const { x, y } = tileAt(lat, lng, STREET_ZOOM);

  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      if (y + dy >= 0 && y + dy < count) {
        quietly(STREET_ZOOM, (x + dx + count) % count, y + dy);
      }
    }
  }

  for (let z = STREET_ZOOM - 1; z > WORLD_MAX_ZOOM; z -= 1) {
    const piece = tileAt(lat, lng, z);

    quietly(z, piece.x, piece.y);
  }
};

// While the map is moved by hand: gets one row of pieces ready beyond the screen's edge it moves towards.
export const prefetchAhead = (map: MapLibreMap, from: { lng: number; lat: number }) => {
  const to = map.getCenter();
  const { z, pieces } = screenPieces(map);

  if (z <= WORLD_MAX_ZOOM) {
    return;
  }

  const a = tileAt(from.lat, from.lng, z);
  const b = tileAt(to.lat, to.lng, z);
  const extra = { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) };

  if (!extra.x && !extra.y) {
    return;
  }

  const shown = new Set(pieces.map(piece => `${piece.x}/${piece.y}`));

  screenPieces(map, extra).pieces
    .filter(piece => !shown.has(`${piece.x}/${piece.y}`))
    .forEach(piece => quietly(piece.z, piece.x, piece.y));
};
