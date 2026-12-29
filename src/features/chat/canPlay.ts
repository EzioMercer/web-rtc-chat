// How long a player gets to read a file's beginning (ms): one that hasn't said anything by then may still play it.
const WAIT_MS = 5000;

// Whether this browser plays the video or sound at `url`. Only a player that looks at the bytes knows: the name of a
// type says too little, and `canPlayType` doesn't know some that play well (video/quicktime in Chromium).
export const canPlay = (url: string): Promise<boolean> => new Promise((resolve) => {
  const player = document.createElement('video');

  const say = (plays: boolean) => {
    window.clearTimeout(timer);
    player.removeAttribute('src');
    resolve(plays);
  };

  const timer = window.setTimeout(() => say(true), WAIT_MS);

  player.preload = 'metadata';
  player.addEventListener('loadedmetadata', () => say(true), { once: true });
  player.addEventListener('error', () => say(false), { once: true });
  player.src = url;
});
