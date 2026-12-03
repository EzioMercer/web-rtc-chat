import { useEffect, useState } from 'react';
import { mapStore } from '../../../core/map/mapStore.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { hasWebGl } from '../../../utils/hasWebGl.ts';
import { LocationMap } from '../LocationMap/LocationMap.tsx';
import { loadRealMap } from '../RealMap/loadRealMap.ts';
import type { MapPlace, RealMap } from '../RealMap/RealMap.tsx';
import styles from './MapView.module.css';

type Props = {
  places: MapPlace[];
  follow?: boolean;
  onChoose?: Parameters<typeof RealMap>[0]['onChoose'];
  // The drawn map shown instead when the real one can't be: its streets' seed.
  seed: string;
};

// The real map, once its code is loaded. When it can't be shown, the drawn map, with a line saying why: this device
// can't draw it (no WebGL), or it is offline before any of the map was saved.
export const MapView = ({ places, follow, onChoose, seed }: Props) => {
  const t = useT();
  const [Real, setReal] = useState<typeof RealMap | null>(null);
  const [why, setWhy] = useState<PlainKey | null>(() => (hasWebGl() ? null : 'map.noWebGl'));

  useEffect(() => {
    if (why) {
      return undefined;
    }

    let alive = true;

    const start = async () => {
      if (!navigator.onLine && !await mapStore.size().catch(() => 0)) {
        throw new Error('Offline, nothing saved');
      }

      return loadRealMap();
    };

    start().then(
      module => alive && setReal(() => module.RealMap),
      () => alive && setWhy('map.offlineFirst'),
    );

    return () => {
      alive = false;
    };
  }, [why]);

  if (Real) {
    return <Real places={places} follow={follow} onChoose={onChoose} />;
  }

  const first = places[0] as MapPlace | undefined;

  return (
    <div className={styles.fallback}>
      {why
        ? (
            <LocationMap seed={seed} live={first?.live}>
              <span className={styles.line}>{t(why)}</span>
            </LocationMap>
          )
        : <div className={styles.loading} />}
    </div>
  );
};
