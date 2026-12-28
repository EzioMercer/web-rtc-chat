// The pages of `context` get no file storage, as in a private window of Safari or Firefox: the app keeps SQLite's file
// and the files' pieces in IndexedDB. (Chromium's own private windows have one.)
export const noFileStorage = context => context.addInitScript(() => {
  StorageManager.prototype.getDirectory = () => (
    Promise.reject(new DOMException('No file storage here', 'SecurityError')));
});
