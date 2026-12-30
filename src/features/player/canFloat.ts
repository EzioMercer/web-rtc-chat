// Whether the browser can keep this video in a small window over other programs, by a button of ours (Firefox shows one
// of its own over every video).
export const canFloat = (video: HTMLVideoElement) => (
  video.ownerDocument.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function'
);
