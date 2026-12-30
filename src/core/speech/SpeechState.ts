// What became of a sound's words (see SpeechRow). Saved as numbers: never change a value; add new ones at the end.
export enum SpeechState {
  // Written out; an empty text: nobody speaks in it.
  Written = 0,
  // Taken away by the user: it isn't written out by itself again.
  Removed = 1,
  // In a language that isn't on this device: it is written out once that is.
  Missing = 2,
  // It couldn't be read, so it isn't tried again by itself.
  Failed = 3,
}
