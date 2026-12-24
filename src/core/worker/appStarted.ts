import { tellWorkers } from './tellWorkers.ts';
import { workerInstalled } from './workerInstalled.ts';

// Tells the worker (public/sw.js) that the app runs: the one of this version takes over if it was waiting, keeps every
// file and drops the older versions'. The page can be there before its worker (straight from the site), which then
// hears it as soon as it is installed.
export const appStarted = async (): Promise<void> => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  const message = { started: __APP_VERSION__ };
  const registration = await navigator.serviceWorker.ready;

  registration.addEventListener('updatefound', () => {
    void workerInstalled(registration).then(() => tellWorkers(message));
  });

  await workerInstalled(registration);
  await tellWorkers(message);
};
