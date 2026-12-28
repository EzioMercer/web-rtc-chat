export const startVideoWorker = () => new Worker(new URL('./videoWorker.ts', import.meta.url), { type: 'module' });
