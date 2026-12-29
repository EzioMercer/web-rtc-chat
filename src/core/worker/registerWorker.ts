// The app's service worker (public/sw.js): keeps the app's files, so it opens offline, streams downloads to disk
// and plays big files piece by piece. Registered at start. Without it (e.g. a private window in some browsers) the app
// needs the network to open, and downloads and what is played are whole in memory.
export const registerWorker = () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  }
};
