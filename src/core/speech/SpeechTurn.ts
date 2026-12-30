// Whose work a speech worker does (see speechPool): what goes on by itself gives way to what the user asked for.
export enum SpeechTurn {
  ByItself,
  // Asked for, and may take minutes: a film.
  Long,
  Asked,
}
