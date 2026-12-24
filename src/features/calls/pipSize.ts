// The small picture's longer side, as a share of its place's longer side (about what video call apps use), with a
// minimum in px, and never more than this share of the place's width or height.
const PIP_SHARE = 0.25;
const PIP_MIN_PX = 100;
const PIP_MAX_SHARE = 0.4;

// Width and height (px) of a small picture shaped `ratio` (width / height) in a place of `w` x `h`.
export const pipSize = (ratio: number, { w, h }: { w: number; h: number }) => {
  const long = Math.max(Math.max(w, h) * PIP_SHARE, PIP_MIN_PX);
  const width = ratio >= 1 ? long : long * ratio;
  const height = ratio >= 1 ? long / ratio : long;
  const scale = Math.min(1, (w * PIP_MAX_SHARE) / width, (h * PIP_MAX_SHARE) / height);

  return { width: width * scale, height: height * scale };
};
