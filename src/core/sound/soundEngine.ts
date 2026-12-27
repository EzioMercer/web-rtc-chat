let context: AudioContext | null = null;
let sounding = 0;

const engine = () => {
  context ??= new AudioContext();

  return context;
};

const pauseUnused = () => {
  if (!sounding) {
    void context?.suspend().catch(() => undefined);
  }
};

// The app's own sounds are made with Web Audio, all on one engine, which is paused whenever nothing sounds. A running
// one during a call can make phones play the call through the music path instead of the call path, and then their echo
// cancelling stops working (the other side hears itself): in a call nothing but the call sounds.
export const soundEngine = {
  // The engine, started for one sound; `stop` once that sound is over.
  start: () => {
    sounding += 1;
    void engine().resume().catch(() => undefined);

    return engine();
  },
  stop: () => {
    sounding -= 1;
    pauseUnused();
  },
  // Audio may only start after the user interacts with the page. Allows it on the first click or key press (then
  // pauses it again), so what comes later can be heard.
  unlock: () => {
    const unlock = () => {
      void engine().resume().then(pauseUnused, () => undefined);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };

    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  },
};
