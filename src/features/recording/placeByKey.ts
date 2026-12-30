// How far an arrow key goes in a recording (ms), or a tenth of a short one.
const JUMP_MS = 5000;

// Where a key goes in a recording of `duration` that is at `position` (ms), as in any timeline; undefined: nowhere.
export const placeByKey = (key: string, position: number, duration: number): number | undefined => {
  const step = Math.min(JUMP_MS, duration / 10);

  return {
    ArrowRight: position + step,
    ArrowUp: position + step,
    ArrowLeft: position - step,
    ArrowDown: position - step,
    Home: 0,
    End: duration,
  }[key];
};
