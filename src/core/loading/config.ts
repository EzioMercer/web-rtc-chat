// How often a file of the app is asked for before it counts as missing, and how long between two tries (ms).
export const LOAD_TRIES = 3;
export const LOAD_RETRY_MS = 1000;

// How long after the start (ms) the files for later are loaded at the latest, also when the page never rests.
export const WARM_UP_WAIT_MS = 2000;
