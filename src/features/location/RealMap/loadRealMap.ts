let loading: Promise<typeof import('./RealMap.tsx')> | null = null;

// Loads the real map's code (MapLibre is big, so it isn't in the app's first load, and the worker keeps it only
// while the real map is on). Once only; a failed load (offline) is tried again next time.
export const loadRealMap = () => {
  loading ??= import('./RealMap.tsx').catch((err: unknown) => {
    loading = null;
    throw err;
  });

  return loading;
};
