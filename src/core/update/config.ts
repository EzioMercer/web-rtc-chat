// How long the worker gets to download a new version's files (ms) before the page says it is out anyway.
export const KEEP_WAIT_MS = 2 * 60_000;

// In the page's address: open the app as the site has it now, not as the worker kept it (public/sw.js and index.html
// know it by the same name).
export const FRESH_PARAM = 'fresh';
