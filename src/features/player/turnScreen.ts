// Not in TypeScript's own list of what browsers have.
type Turning = ScreenOrientation & { lock?: (to: 'landscape') => Promise<void> };

// A wide video in full screen on a phone held upright: the picture is turned to fill the screen, as players do, where
// the browser lets a page do it (Chrome on Android). Leaving full screen turns it back.
export const turnScreen = (video: HTMLVideoElement) => {
  if (video.videoWidth > video.videoHeight) {
    const turning: Turning | undefined = video.ownerDocument.defaultView?.screen.orientation;

    turning?.lock?.('landscape').catch(() => undefined);
  }
};
