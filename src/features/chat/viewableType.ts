// Types the browser shows by itself without running anything the file holds: pictures (not SVG, which can carry
// scripts), video, audio and PDF (its viewer runs apart from the page). The sender names the type, so a file opens as
// one of these or not at all: never as HTML or anything else that would run in the app's own origin. Null: download
// it instead.
const SHOWN = /^(image\/(png|jpeg|gif|webp|avif|bmp)|video\/[\w.+-]+|audio\/[\w.+-]+|application\/pdf)$/;

export const viewableType = (mime: string): string | null => {
  const type = (mime.split(';')[0] ?? '').trim().toLowerCase();

  return SHOWN.test(type) ? type : null;
};
