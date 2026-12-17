import { fitEmoji } from './fitEmoji.ts';

// What a one-emoji box holds after an edit of it, when it held `previous`, or null to refuse the edit and keep
// `previous`. One emoji replaces another (typed or picked next to it, the old one is dropped), and a deletion that
// leaves only a piece of a joined emoji (some browsers delete them piece by piece) clears it.
export const nextEmoji = (previous: string, typed: string) => {
  const fitted = fitEmoji(typed);

  if (fitted !== null) {
    return fitted;
  }

  if (typed.length < previous.length && previous.includes(typed)) {
    return '';
  }

  const added = previous && typed.includes(previous) ? fitEmoji(typed.replace(previous, '')) : null;

  return added || null;
};
