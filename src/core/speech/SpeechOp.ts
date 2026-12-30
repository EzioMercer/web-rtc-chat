// What the page asks of a speech worker (see speechWorker). Only in memory.
export enum SpeechOp {
  // The engine's code, and what every language needs. The first thing asked.
  Start = 0,
  // A language's model.
  Load = 1,
  // Whether that is loaded still.
  Has = 5,
  // Takes a sound, and says how each language sounds in it.
  Hear = 2,
  // Writes that sound out.
  Write = 3,
  // Stops the writing under way, which then answers null.
  Stop = 4,
}
