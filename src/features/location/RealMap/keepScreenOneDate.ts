import type { Map as MapLibreMap } from 'maplibre-gl';
import { buildDate } from '../../../core/map/buildDate.ts';
import { OLD_MAP_MS } from '../../../core/map/config.ts';
import { downloadPiece } from '../../../core/map/loadPiece.ts';
import { mapNetwork } from '../../../core/map/mapNetwork.ts';
import { mapStore } from '../../../core/map/mapStore.ts';
import { pieceName } from '../../../core/map/pieceName.ts';
import { now } from '../../../core/time/now.ts';

// The map's source of pieces, as named in mapStyle.json.
const SOURCE = 'openmaptiles';

// Keeps what a screen shows from one map build, so roads meet at the pieces' edges: whenever the map stops moving,
// if its pieces come from different builds (a missing one was downloaded from a newer build), or all from a build
// older than a month while a newer one is out, every piece on the screen is downloaded again and they are all
// swapped at once. Tells the screen's build as it changes. Returns the way to stop.
export const keepScreenOneDate = (
  map: MapLibreMap,
  screenPieces: (map: MapLibreMap) => { pieces: { z: number; x: number; y: number }[] },
  onBuild: (build: string | null) => void,
) => {
  let busy = false;
  let stopped = false;
  // A screen whose renewal failed isn't tried again until the map moves.
  let failed = '';

  const renew = async () => {
    const { pieces } = screenPieces(map);
    const screen = pieces.map(({ z, x, y }) => pieceName(z, x, y)).join(' ');
    const saved = await Promise.all(pieces.map(({ z, x, y }) => mapStore.find(pieceName(z, x, y))));
    const builds = [...new Set(saved.map(piece => piece?.build).filter(build => build !== undefined))].sort();
    const newest = builds.at(-1) ?? null;

    onBuild(newest);

    if (!newest || screen === failed || saved.some(piece => !piece)) {
      return;
    }

    let target = newest;

    if (builds.length === 1) {
      const made = buildDate(newest);

      if (made === null || now() - made < OLD_MAP_MS) {
        return;
      }

      target = await mapNetwork.currentBuild();

      if (target <= newest) {
        return;
      }
    }

    const stale = pieces.filter((_, i) => saved[i]?.build !== target);

    try {
      await Promise.all(stale.map(({ z, x, y }) => downloadPiece(z, x, y)));
    } catch {
      // Offline or down: this screen stays as it is until the map moves.
      failed = screen;

      return;
    }

    if (!stopped) {
      map.refreshTiles(SOURCE, pieces);
    }
  };

  // Not saved or not reachable: the next stop tries again.
  const check = () => {
    if (busy || stopped) {
      return;
    }

    busy = true;
    void renew().catch(() => undefined).finally(() => {
      busy = false;
    });
  };

  const onIdle = () => check();

  map.on('idle', onIdle);

  return () => {
    stopped = true;
    map.off('idle', onIdle);
  };
};
