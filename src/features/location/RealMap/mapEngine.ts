import * as maplibre from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { loadMapFile } from '../../../core/map/loadMapFile.ts';
import { loadPiece } from '../../../core/map/loadPiece.ts';

maplibre.setWorkerUrl(workerUrl);

// The map's pieces: "mappiece://14/8800/5400". Read from the saved map, downloaded only when missing.
maplibre.addProtocol('mappiece', async (params, abort) => {
  const [z, x, y] = params.url.slice('mappiece://'.length).split('/').map(Number);
  const piece = await loadPiece(z, x, y, abort.signal);

  return { data: piece.bytes.slice().buffer };
});

// The map's other files: fonts' letters and icons ("mapfile://fonts/…"), saved for good once downloaded.
maplibre.addProtocol('mapfile', async (params, abort) => {
  const bytes = await loadMapFile(params.url.slice('mapfile://'.length), abort.signal);

  if (params.type === 'json') {
    return { data: JSON.parse(new TextDecoder().decode(bytes)) as object };
  }

  return { data: bytes.slice().buffer };
});

// MapLibre, with the app's own map addresses (see mapStyle.json). Loaded only with the real map.
export const mapEngine = maplibre;
