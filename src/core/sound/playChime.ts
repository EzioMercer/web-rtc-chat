import { playNote } from './playNote.ts';
import { soundEngine } from './soundEngine.ts';

// Two notes going up, softer than a call.
const NOTES = [{ at: 0, freq: 987.77 }, { at: 0.12, freq: 1318.51 }];
const LOUDNESS = 0.15;

// From the first note until the last one is gone (ms).
const LENGTH_MS = 1200;

// A browser keeps audio off until the user has clicked the page. Not on by now (ms): silent, instead of sounding at
// the next click.
const START_MS = 500;

const after = (ms: number) => new Promise<false>((resolve) => {
  setTimeout(() => resolve(false), ms);
});

// The short sound of a new message. Never in a call (see soundEngine): the caller sees to that.
export const playChime = async (): Promise<void> => {
  const context = soundEngine.start();

  if (await Promise.race([context.resume().then(() => true, () => false), after(START_MS)])) {
    const output = context.createGain();

    output.gain.value = LOUDNESS;
    output.connect(context.destination);
    NOTES.forEach(({ at, freq }) => playNote(context, output, freq, context.currentTime + 0.05 + at));
    await after(LENGTH_MS);
    output.disconnect();
  }

  soundEngine.stop();
};
