import { FRESH_PARAM } from './config.ts';

// Opens the app again as the site has it now, not as the worker kept it (public/sw.js): what was kept could be what
// is broken. Offline, the kept one opens after all. A new address each time: Safari can answer one it opened a while
// ago from its own copy.
export const reloadApp = () => {
  const address = new URL(window.location.href);

  address.searchParams.set(FRESH_PARAM, String(Math.random()));
  window.location.replace(address);
};
