// The most times of `times` that are already in order (each at least the one before it), as their indexes: the
// longest run that needs no change. Of runs as long, the one with the later times wins (what was written last is
// the likelier right). Slow for very long lists, which never come here (see settledTimes).
export const keptInOrder = (times: number[]): Set<number> => {
  const length: number[] = [];
  const previous: number[] = [];

  times.forEach((time, i) => {
    length[i] = 1;
    previous[i] = -1;

    for (let j = i - 1; j >= 0; j -= 1) {
      if (times[j] <= time && length[j] + 1 > length[i]) {
        length[i] = length[j] + 1;
        previous[i] = j;
      }
    }
  });

  let end = -1;

  length.forEach((value, i) => {
    if (end < 0 || value >= length[end]) {
      end = i;
    }
  });

  const kept = new Set<number>();

  for (let i = end; i >= 0; i = previous[i]) {
    kept.add(i);
  }

  return kept;
};
