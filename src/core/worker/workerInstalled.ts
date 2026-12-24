// Waits until the worker being installed, if any, has every file of its version (or gave up).
export const workerInstalled = ({ installing }: ServiceWorkerRegistration): Promise<void> => new Promise((resolve) => {
  const check = () => {
    if (!installing || installing.state !== 'installing') {
      resolve();
    }
  };

  installing?.addEventListener('statechange', check);
  check();
});
