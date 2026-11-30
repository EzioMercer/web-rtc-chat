import { fitMood } from './fitMood.ts';

// The mood after an edit of the field that held `previous`, or null to refuse the edit and keep `previous`. One
// emoji replaces another (typed or picked next to it, the old one is dropped), and a deletion that leaves only a piece
// of a joined emoji (some browsers delete them piece by piece) clears it.
export const nextMood = (previous: string, typed: string) => {
  const fitted = fitMood(typed);

  if (fitted !== null) {
    return fitted;
  }

  if (typed.length < previous.length && previous.includes(typed)) {
    return '';
  }

  const added = previous && typed.includes(previous) ? fitMood(typed.replace(previous, '')) : null;

  return added || null;
};
