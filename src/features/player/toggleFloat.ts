// Puts the video in the browser's small window over all other programs, or back into its place.
export const toggleFloat = (video: HTMLVideoElement) => {
  const page = video.ownerDocument;

  const done = page.pictureInPictureElement === video
    ? page.exitPictureInPicture()
    : video.requestPictureInPicture();

  // Refused: it stays where it is.
  done.catch(() => undefined);
};
