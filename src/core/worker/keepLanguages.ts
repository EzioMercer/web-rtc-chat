// Tells the worker (public/sw.js) which languages are on this device: it keeps exactly their files, also through app
// updates (a new version's files are downloaded for them), and drops the others. Without a worker, nothing to do.
export const keepLanguages = (codes: string[]) => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  navigator.serviceWorker.ready
    .then(registration => registration.active?.postMessage({ languages: codes }))
    .catch(() => undefined);
};
