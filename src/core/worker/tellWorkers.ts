// Tells the service worker (public/sw.js) something about this page, and the worker of a newer version that waits to
// take over: it keeps its own files by the same words. Without a worker, nothing to do.
export const tellWorkers = async (message: object): Promise<void> => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  const { active, waiting } = await navigator.serviceWorker.ready;

  active?.postMessage(message);
  waiting?.postMessage(message);
};
