// A video's width by its height, as it is shown; 0 while that isn't known, and for a sound.
export const shapeOf = (media: HTMLMediaElement) => {
  const { videoWidth = 0, videoHeight = 0 } = media as Partial<HTMLVideoElement>;

  return videoHeight && videoWidth / videoHeight;
};
