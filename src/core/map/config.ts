// Where the real map comes from: OpenFreeMap's vector tiles (the OpenMapTiles schema), fonts and icons. Asked only
// while the real map is on (Settings → Maps) and the piece isn't saved yet.
export const MAP_HOST = 'https://tiles.openfreemap.org';

// Tells which build of the map is current (its name is in the pieces' address). Any build's address gets the
// current one: old builds aren't kept.
export const MAP_INFO_URL = `${MAP_HOST}/planet`;

// The most detailed level of the map's pieces: streets, about 2 km across. Closer zooms enlarge these.
export const STREET_ZOOM = 14;

// The world's first levels (countries, seas, big cities), 341 pieces of about 30 MB, are downloaded once, at the
// first look at the real map, and never removed by themselves: zooming out always works, even offline.
export const WORLD_MAX_ZOOM = 4;

// About how much the world's first levels take saved (measured: 31.9 million bytes, 30.4 MB as the app counts, in
// late 2026), to say how far their download got. Only "about": each map build differs a little.
export const WORLD_BYTES = 30 * 1024 * 1024;

// OpenFreeMap's rule for downloads: no more than 4 at once.
export const MAX_PARALLEL = 4;

// A piece no screen showed for this long is removed (the world's aren't).
export const UNUSED_MS = 30 * 24 * 60 * 60_000;

// A screen whose map is older than this gets the current map, if a newer one is out.
export const OLD_MAP_MS = 30 * 24 * 60 * 60_000;

// How often to look again which map build is current, during one visit.
export const MAP_INFO_EVERY_MS = 60 * 60_000;

// After a failed download, wait this long before trying again, doubling after each failure up to the most...
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MOST_MS = 5 * 60_000;

// ...and give up on one download after this long.
export const FETCH_TIMEOUT_MS = 30_000;

// What a piece may unzip into at most (the biggest are about 1 MB): anything bigger is not a map piece.
export const MAX_PIECE_BYTES = 10_000_000;

// The list of saved pieces is written this long after its last change (when they were last seen changes often).
export const SAVE_LIST_DELAY_MS = 3_000;
