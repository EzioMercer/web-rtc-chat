// Writes src/features/location/RealMap/mapStyle.json, how the real map is drawn, from OpenFreeMap's "Bright" style
// (OSM Bright: BSD-3-Clause code, CC-BY 4.0 design, © OpenMapTiles). Its addresses are turned into the app's own
// (mappiece://, mapfile://), which read the saved map first and download only what is missing; the labels' language
// is set when the map opens. Run it to take OpenFreeMap's newer style:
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
style.layers = style.layers.filter(layer => !layer.source || layer.source === name);
writeFileSync(OUT, `${JSON.stringify(style)}\n`);
console.log(`${OUT}: ${style.layers.length} layers`);
