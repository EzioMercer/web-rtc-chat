// Goes to a moment of a video (seconds) once it has drawn the one it is on its way to. Returns what stops that.
export const keepAt = (video: HTMLVideoElement, at: number) => {
  const go = () => {
    if (!video.seeking && video.currentTime !== at) {
      video.currentTime = at;
    }
  };

  go();
  video.addEventListener('seeked', go);

  return () => video.removeEventListener('seeked', go);
};
