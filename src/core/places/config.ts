// The address search: OpenStreetMap's Nominatim, asked only when Search is pressed, with the real map on. Its rules
// (operations.osmfoundation.org/policies/nominatim): at most one search a second, never as the words are typed, the
// app named (the site's address goes as the referrer), answers kept.
export const SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

// How many places one search returns (one request either way; Nominatim allows up to 40).
export const SEARCH_LIMIT = 10;

// The least time between two searches from this device: Nominatim's limit.
export const SEARCH_GAP_MS = 1000;

// A search without an answer by then has failed.
export const SEARCH_TIMEOUT_MS = 15_000;

// The longest search sent; longer words are cut.
export const MAX_QUERY_CHARS = 200;

// The longest answer read: ten places are a few kilobytes, so anything bigger isn't Nominatim's.
export const MAX_ANSWER_CHARS = 1_000_000;

// The area sent with a search, so places there come first: a box this many degrees tall (about 110 km)...
export const AREA_DEG = 1;

// ...around the map's centre snapped to a grid of this many degrees (about 55 km), so the box never says where on the
// map we are: only roughly which city, as an IP address does.
export const AREA_GRID_DEG = 0.5;

// How many searches' answers are kept in memory for the page's life, so the same search isn't asked twice.
export const CACHE_SIZE = 50;

// The longest name or address line shown for a place; longer ones are cut.
export const MAX_NAME_CHARS = 200;
