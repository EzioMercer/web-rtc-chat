// Tells the worker (public/sw.js) whether the real map is on: it keeps the map engine's files (also through app
// updates) only then, and drops them otherwise. Without a worker, nothing to do.
export const keepMapFiles = (on: boolean) => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  navigator.serviceWorker.ready
    .then(registration => registration.active?.postMessage({ map: on }))
    .catch(() => undefined);
};
