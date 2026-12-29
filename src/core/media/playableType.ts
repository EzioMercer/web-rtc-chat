const PLAYABLE = /^(video|audio)\/[\w.+-]+$/;

// A video's or sound's type without its details ("; codecs=…"), or null for anything else. The sender names a file's
// type, so only what this gives back may be the type of an address in the app's own origin.
export const playableType = (mime: string): string | null => {
  const type = (mime.split(';')[0] ?? '').trim().toLowerCase();

  return PLAYABLE.test(type) ? type : null;
};
