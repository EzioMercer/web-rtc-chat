// Writes src/features/location/RealMap/mapStyle.json, how the real map is drawn, from OpenFreeMap's "Bright" style
// (OSM Bright: BSD-3-Clause code, CC-BY 4.0 design, © OpenMapTiles). Its addresses are turned into the app's own
// (mappiece://, mapfile://), which read the saved map first and download only what is missing; every colour becomes
// a name ("@water"), filled from mapColors.ts' light or dark set when the map opens; the labels' language is set
// then too. A colour this script can't name stops it: add a rule below. Run it to take OpenFreeMap's newer style:
//   NODE_USE_ENV_PROXY=1 node scripts/make-map-style.mjs
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://tiles.openfreemap.org/styles/bright';
const HOST = 'https://tiles.openfreemap.org/';
const OUT = 'src/features/location/RealMap/mapStyle.json';
const response = await fetch(SOURCE);

if (!response.ok) {
  throw new Error(`${SOURCE}: ${response.status}`);
}

const style = await response.json();
const vector = Object.entries(style.sources).filter(([, source]) => source.type === 'vector');

if (vector.length !== 1 || !style.glyphs.startsWith(HOST) || !style.sprite.startsWith(HOST)) {
  throw new Error('The style changed: check its sources, glyphs and sprite by hand');
}

const [name] = vector[0];

style.sources = {
  [name]: {
    type: 'vector',
    tiles: ['mappiece://{z}/{x}/{y}'],
    minzoom: 0,
    maxzoom: 14,
    attribution: '© <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> '
      + '© <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> '
      + '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap '
      + 'contributors</a>',
  },
};
style.glyphs = style.glyphs.replace(HOST, 'mapfile://');
style.sprite = style.sprite.replace(HOST, 'mapfile://');

// Road number shields: mostly American, and their filters warn in MapLibre.
const SHIELDS = /shield/;

// Each colour's name, by the layer and the paint property: the first rule whose pattern matches the layer's id.
const textColor = id => [
  [/^water|waterway/, '@waterText'],
  [/^poi_transit/, '@transitText'],
  [/^poi|^airport/, '@poiText'],
  [/^highway-name/, '@roadText'],
  [/^label_(other|state)/, '@placeSoft'],
  [/^label_/, '@placeText'],
].find(([pattern]) => pattern.test(id))?.[1];

const shapeColor = (id, property) => [
  [/^background$|pier|bridge-path-casing/, '@land'],
  [/glacier|ice-shelf/, '@ice'],
  [/residential|suburb|landuse-railway/, '@urban'],
  [/commercial/, '@commercial'],
  [/industrial/, '@industrial'],
  [/cemetery/, '@cemetery'],
  [/hospital/, '@hospital'],
  [/school/, '@school'],
  [/^park$|grass/, '@park'],
  [/wood/, '@wood'],
  [/sand/, '@sand'],
  [/^water|^waterway/, '@water'],
  [/^building/, property === 'fill-outline-color' ? '@buildingEdge' : '@building'],
  [/highway-area/, property === 'fill-outline-color' ? '@minorEdge' : '@minor'],
  [/aeroway.*casing/, '@airportEdge'],
  [/aeroway/, '@airport'],
  [/motorway.*casing/, '@motorwayEdge'],
  [/(trunk|primary).*casing/, '@majorEdge'],
  [/(secondary|link).*casing/, '@roadEdge'],
  [/(minor|service).*casing/, '@minorEdge'],
  [/path/, '@path'],
  [/motorway/, '@motorway'],
  [/trunk|primary/, '@major'],
  [/secondary|link/, '@road'],
  [/minor|service-track/, '@minor'],
  [/rail|cablecar/, '@rail'],
  [/ferry/, '@ferry'],
  [/boundary/, '@border'],
].find(([pattern]) => pattern.test(id))?.[1];

const colorName = (id, property) => {
  if (property === 'text-halo-color') {
    return '@halo';
  }

  return property === 'text-color' ? textColor(id) : shapeColor(id, property);
};

const unnamed = [];

style.layers = style.layers
  .filter(layer => (!layer.source || layer.source === name) && !SHIELDS.test(layer.id))
  .map((layer) => {
    const paint = { ...layer.paint };

    // Labels get a halo in both sets, so they read over roads in the dark one too.
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      paint['text-halo-color'] ??= '#fff';
      paint['text-halo-width'] ??= 1;
    }

    for (const property of Object.keys(paint).filter(key => key.endsWith('-color'))) {
      const named = colorName(layer.id, property);

      if (named) {
        paint[property] = named;
      } else {
        unnamed.push(`${layer.id} ${property}`);
      }
    }

    // A colour's own see-through steps went with it; the names' colours are see-through where they need to be.
    if (/residential|suburb|landuse-railway|^park$|wood/.test(layer.id)) {
      delete paint['fill-opacity'];
    }

    return { ...layer, paint };
  });

if (unnamed.length) {
  throw new Error(`No colour name for: ${unnamed.join(', ')}`);
}

writeFileSync(OUT, `${JSON.stringify(style)}\n`);
console.log(`${OUT}: ${style.layers.length} layers`);
