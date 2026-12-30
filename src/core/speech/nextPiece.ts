// Which piece of a sound is written out next: the one after the last, so the text goes on without a break, but the one
// being played (`wanted`) once that is somewhere else that has no text yet; at the end, what was passed over. Null:
// all of them are done.
export const nextPiece = (count: number, done: ReadonlySet<number>, last: number | null, wanted: number) => {
  const isLeft = (n: number) => n >= 0 && n < count && !done.has(n);

  const following = last === null ? null : last + 1;

  if (following !== null && isLeft(following) && (!isLeft(wanted) || wanted === following || wanted === last)) {
    return following;
  }

  const left = Array.from({ length: count }, (_, n) => n).filter(isLeft);

  return left.find(n => n >= wanted) ?? left[0] ?? null;
};
