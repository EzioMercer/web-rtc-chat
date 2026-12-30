import type { AppThunk } from '../../store.ts';

// The languages that can be written out on this device now.
export const languagesHere = (): AppThunk<string[]> => (_, getState) => {
  const { here, list } = getState().speech;

  return [...new Set((list?.models ?? []).filter(({ name }) => here && name in here)
    .flatMap(({ languages }) => languages))];
};
