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
  // Only takes it.
  Take = 6,
  // Writes that sound out, from its beginning, or going on after the one before it.
  Write = 3,
  // Nothing more comes: the words it still waited with.
  Finish = 7,
  // Stops the writing under way, which then answers false.
  Stop = 4,
}
