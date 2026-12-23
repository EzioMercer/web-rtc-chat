import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { AllPaintProperties, GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl';
import { ROUGH_ACCURACY_M } from '../../../core/location/config.ts';
import { buildDate } from '../../../core/map/buildDate.ts';
import { mapNetwork } from '../../../core/map/mapNetwork.ts';
import { MapStatus } from '../../../core/map/MapStatus.ts';
import { mapStore } from '../../../core/map/mapStore.ts';
import { mapWorld } from '../../../core/map/mapWorld.ts';
import { worldValues } from '../../../core/map/worldValues.ts';
import { Motion } from '../../../core/theme/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import type { GeoPoint } from '../../../core/chat/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { accuracyCircle } from './accuracyCircle.ts';
import { keepScreenOneDate } from './keepScreenOneDate.ts';
import { mapColors } from './mapColors.ts';
import { mapCredits } from './mapCredits.ts';
import { mapEngine } from './mapEngine.ts';
import { MapDot } from './MapDot.tsx';
import style from './mapStyle.json';
import { prefetchAhead, prefetchAround } from './prefetch.ts';
import styles from './RealMap.module.css';
import { screenPieces } from './screenPieces.ts';

// A place drawn on the map: a pin, or a person's picture for a live location.
export type MapPlace = GeoPoint & {
  id: string;
  live?: { picture?: string | null; name?: string; running: boolean };
  // Where we are now (see MapDot).
  here?: boolean;
};

type Props = {
  // The first one is the one the map opens on (and follows, with `follow`); with two, both are in view.
  places: MapPlace[];
  // Keeps the first place in the middle as it moves, until the map is moved by hand.
  follow?: boolean;
  // Lets a place be chosen: once the map is moved by hand, a pin stays in its middle and the place under it is told
  // as the map moves; null when the button brings the first place (where we are) back.
  onChoose?: (point: GeoPoint | null) => void;
  // A place to go to (a new object each time): the map flies there as if moved by hand, so with onChoose it is the
  // place chosen; zoomed to show its box (west, south, east, north) if it has one.
  goTo?: { point: GeoPoint; bounds?: [number, number, number, number] } | null;
};

// How long a place takes to glide to where it moved.
const GLIDE_MS = 1000;

// How long the map's words take to fade in (MapLibre's own time).
const FADE_MS = 300;
const STREET_VIEW_ZOOM = 15;
// The closest a place gone to is shown (a house), and the room kept around its box.
const GO_TO_MAX_ZOOM = 17;
const GO_TO_PADDING = 40;
const ACCURACY = 'accuracy';

// The old pieces are removed once a visit, when a map first opens.
let tidied = false;

type Colors = Record<string, string>;

// A layer's paint with its colour names ("@water") turned into colours.
const painted = (paint: object, colors: Colors) => Object.fromEntries(Object.entries(paint).map(([key, value]) => (
  [key, typeof value === 'string' && value.startsWith('@') ? colors[value.slice(1)] : value]
)));

// The map's drawing in the given colours, with labels in the app's language where the map has them (else the local
// name).
const localStyle = (language: string, colors: Colors): StyleSpecification => {
  const code = language.split('-')[0];
  const name = ['coalesce', ['get', `name:${code}`], ['get', 'name']];
  const source = style as unknown as StyleSpecification;

  return {
    ...source,
    layers: source.layers.map((layer) => {
      const field = layer.type === 'symbol' ? layer.layout?.['text-field'] : undefined;
      const layout = field && JSON.stringify(field).includes('"name')
        ? { ...layer.layout, 'text-field': name }
        : layer.layout;

      return {
        ...layer,
        ...(layout ? { layout } : {}),
        ...(layer.paint ? { paint: painted(layer.paint, colors) } : {}),
      } as typeof layer;
    }),
  };
};

type Shown = { marker: Marker; element: HTMLElement; at: GeoPoint; glide: number };

// The real map (MapLibre, with OpenFreeMap's pieces saved on this device): pinch or two-finger scroll zooms, a drag
// moves it. Says how old the map on screen is, and when it can't download, that it shows what is saved.
export const RealMap = ({ places, follow = false, onChoose, goTo }: Props) => {
  const t = useT();
  const format = useFormat();
  const language = useAppSelector(state => state.app.language);
  const look = useAppSelector(state => state.theme.look);
  const still = useAppSelector(state => state.theme.motion === Motion.Off);
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const shown = useRef(new Map<string, Shown>());
  const [elements, setElements] = useState<Map<string, HTMLElement>>(new Map());
  const [ready, setReady] = useState(false);
  const [build, setBuild] = useState<string | null>(null);
  // Off once the map is moved by hand: then a button brings the first place back to the middle.
  const [following, setFollowing] = useState(true);
  // The same, for the map's own events.
  const followingRef = useRef(following);
  const status = useSyncExternalStore(mapNetwork.watch, mapNetwork.status);
  const world = useSyncExternalStore(mapWorld.watch, mapWorld.progress);
  const choose = useRef(onChoose);
  // Whether the map is on a place yet: one opened before its place was found goes there once it is.
  const placed = useRef(places.length > 0);
  const first = places[0] as MapPlace | undefined;

  // Choosing again (after it was turned off) starts with the place in the middle, if the map was moved by hand.
  useEffect(() => {
    choose.current = onChoose;

    const center = mapRef.current?.getCenter();

    if (onChoose && center && !followingRef.current) {
      onChoose({ lat: center.lat, lng: center.lng });
    }
  }, [onChoose]);

  // The map is made once, with the places, language and colours it opens with; changes to the places are followed
  // below, the others need a new window.
  const makeMap = useEffectEvent((container: HTMLDivElement) => {
    const start = places[0] as MapPlace | undefined;
    const map = new mapEngine.Map({
      container,
      style: localStyle(language, mapColors[look]),
      center: start ? [start.lng, start.lat] : [0, 20],
      zoom: start ? STREET_VIEW_ZOOM : 1,
      maxZoom: 19,
      // Our own credit line instead (see mapCredits): always shown, with the map's date, not a card.
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      // Every move of the map's own (going to a place, gliding on after a drag), whatever the device asks.
      reduceMotion: still,
      fadeDuration: still ? 0 : FADE_MS,
    });

    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();

    if (places.length > 1) {
      const bounds = new mapEngine.LngLatBounds();

      places.forEach(place => bounds.extend([place.lng, place.lat]));
      map.fitBounds(bounds, { padding: 70, maxZoom: STREET_VIEW_ZOOM, duration: 0 });
    }

    mapWorld.start();

    if (!tidied) {
      tidied = true;
      void mapStore.removeUnused().catch(() => undefined);
    }

    places.forEach(place => prefetchAround(place.lat, place.lng));

    const stopDate = keepScreenOneDate(map, screenPieces, setBuild);
    let from = map.getCenter();

    map.on('movestart', () => {
      from = map.getCenter();
    });
    map.on('moveend', () => prefetchAhead(map, from));
    map.on('dragstart', () => {
      followingRef.current = false;
      setFollowing(false);
    });
    map.on('move', () => {
      const center = map.getCenter();

      if (!followingRef.current) {
        choose.current?.({ lat: center.lat, lng: center.lng });
      }
    });
    map.on('load', () => {
      map.addSource(ACCURACY, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: ACCURACY,
        type: 'fill',
        source: ACCURACY,
        paint: { 'fill-color': mapColors[look].here, 'fill-opacity': 0.15 },
      });
      map.addLayer({
        id: `${ACCURACY}-edge`,
        type: 'line',
        source: ACCURACY,
        paint: { 'line-color': mapColors[look].here, 'line-opacity': 0.5, 'line-width': 1.5 },
      });
      setReady(true);
    });
    mapRef.current = map;

    const markers = shown.current;

    return () => {
      stopDate();
      markers.forEach(item => cancelAnimationFrame(item.glide));
      markers.clear();
      map.remove();
      mapRef.current = null;
    };
  });

  useEffect(() => (holder.current ? makeMap(holder.current) : undefined), []);

  // The places: added, moved (gliding) and removed as they change; the first one followed.
  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const markers = shown.current;
    let changed = false;

    for (const [id, item] of markers) {
      if (!places.some(place => place.id === id)) {
        cancelAnimationFrame(item.glide);
        item.marker.remove();
        markers.delete(id);
        changed = true;
      }
    }

    if (first && !placed.current) {
      placed.current = true;
      map.jumpTo({ center: [first.lng, first.lat], zoom: STREET_VIEW_ZOOM });
      prefetchAround(first.lat, first.lng);
    }

    places.forEach((place, i) => {
      const item = markers.get(place.id);

      if (!item) {
        const element = document.createElement('div');
        const marker = new mapEngine.Marker({ element, anchor: place.live || place.here ? 'center' : 'bottom' })
          .setLngLat([place.lng, place.lat])
          .addTo(map);

        markers.set(place.id, { marker, element, at: { lat: place.lat, lng: place.lng }, glide: 0 });
        changed = true;

        return;
      }

      if (item.at.lat === place.lat && item.at.lng === place.lng) {
        return;
      }

      cancelAnimationFrame(item.glide);
      item.at = { lat: place.lat, lng: place.lng };

      const begin = performance.now();
      const was = item.marker.getLngLat();

      const step = (now: number) => {
        const k = still ? 1 : Math.min(1, (now - begin) / GLIDE_MS);
        const ease = k * (2 - k);

        item.marker.setLngLat([was.lng + (place.lng - was.lng) * ease, was.lat + (place.lat - was.lat) * ease]);
        item.glide = k < 1 ? requestAnimationFrame(step) : 0;
      };

      item.glide = requestAnimationFrame(step);

      if (i === 0 && follow && following) {
        map.easeTo({ center: [place.lng, place.lat], duration: GLIDE_MS });
      }
    });

    if (changed) {
      setElements(new Map([...markers].map(([id, item]) => [id, item.element])));
    }
  }, [places, first, follow, following, still]);

  // A place to go to: following stops (the pin stays in the middle and the button brings the first place back), and the
  // map's moves tell onChoose where it is, ending on the place.
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !goTo) {
      return;
    }

    const { point, bounds } = goTo;

    // The window may have just changed around the map (the search's list closing): sized first, as a resize during
    // the flight would land it off the place.
    map.resize();

    const fit = bounds ? map.cameraForBounds(bounds, { padding: GO_TO_PADDING })?.zoom : undefined;

    placed.current = true;
    followingRef.current = false;
    setFollowing(false);
    map.flyTo({ center: [point.lng, point.lat], zoom: Math.min(GO_TO_MAX_ZOOM, fit ?? STREET_VIEW_ZOOM) });
    prefetchAround(point.lat, point.lng);
  }, [goTo]);

  // Another theme: the same map, recoloured.
  const shownLook = useRef(look);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !ready || shownLook.current === look) {
      return;
    }

    shownLook.current = look;
    localStyle(language, mapColors[look]).layers.forEach((layer) => {
      Object.entries(layer.paint ?? {}).forEach(([key, value]) => {
        if (key.endsWith('-color')) {
          map.setPaintProperty(layer.id, key as keyof AllPaintProperties, value);
        }
      });
    });
    map.setPaintProperty(ACCURACY, 'fill-color', mapColors[look].here);
    map.setPaintProperty(`${ACCURACY}-edge`, 'line-color', mapColors[look].here);
  }, [look, ready, language]);

  // A circle around each place found only roughly.
  useEffect(() => {
    const source = ready ? mapRef.current?.getSource<GeoJSONSource>(ACCURACY) : undefined;

    source?.setData({
      type: 'FeatureCollection',
      features: places
        .filter(place => place.accuracy !== undefined && place.accuracy > ROUGH_ACCURACY_M)
        .map(place => ({
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: [accuracyCircle(place.lat, place.lng, place.accuracy ?? 0)] },
        })),
    });
  }, [places, ready]);

  const backToFirst = () => {
    followingRef.current = true;
    setFollowing(true);
    choose.current?.(null);

    if (first) {
      mapRef.current?.easeTo({ center: [first.lng, first.lat], duration: GLIDE_MS / 2 });
    }
  };

  const made = build ? buildDate(build) : null;

  const line = () => {
    if (status === MapStatus.Offline) {
      return t('map.offline');
    }

    if (status === MapStatus.Down) {
      return t('map.down');
    }

    return world !== null && world.part < 1 ? t('maps.world', worldValues(world)) : null;
  };

  return (
    <div className={styles.map}>
      <div ref={holder} className={styles.holder} />
      {onChoose && !following && (
        <span className={styles.chooser}>
          <MapDot />
        </span>
      )}
      {line() && <span className={styles.line}>{line()}</span>}
      <span className={styles.credit}>
        {made !== null && <span>{t('map.date', { date: format.date(made, true) })}</span>}
        <span className={styles.names} dir="ltr">
          {mapCredits.map(credit => (
            <a key={credit.url} href={credit.url} target="_blank" rel="noreferrer noopener">{credit.name}</a>
          ))}
        </span>
      </span>
      {!following && first && (
        <span className={styles.back}>
          <IconButton
            icon="locate"
            label={t(first.here ? 'map.backToMe' : 'map.backToPlace')}
            variant={IconButtonVariant.Neutral}
            onClick={backToFirst}
          />
        </span>
      )}
      {places.map((place) => {
        const element = elements.get(place.id);

        return element && createPortal(<MapDot live={place.live} here={place.here} />, element, place.id);
      })}
    </div>
  );
};
