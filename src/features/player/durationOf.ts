// How long it is (seconds); 0 while that isn't known: not read yet, or a recording that doesn't say.
export const durationOf = (media: HTMLMediaElement) => (Number.isFinite(media.duration) ? media.duration : 0);
