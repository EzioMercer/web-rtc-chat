// A video's or sound's type as a tab of its own needs it. Chromium's tab goes by the type's name and downloads one it
// doesn't know (an iPhone's .mov, video/quicktime), though the player in that tab looks at the bytes: so it gets a
// name it knows.
export const tabType = (type: string): string => (
  document.createElement('video').canPlayType(type) ? type : type.replace(/\/.*/, '/mp4')
);
