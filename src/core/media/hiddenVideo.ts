// A silent video nobody sees, to draw its pictures from. Safari only draws videos that are on the page and within the
// screen, so it is there, invisible, in a corner. `remove` it after.
export const hiddenVideo = (): HTMLVideoElement => {
  const video = document.createElement('video');

  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  video.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(video);

  return video;
};
