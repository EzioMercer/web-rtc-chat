// What will become of a file chosen to be sent smaller (see previewSmaller).
export enum Outlook {
  // Its smaller copy is made: it goes.
  Made = 0,
  // A smaller copy is made of it once it is sent.
  Later = 1,
  // It goes as it is: it is small already, or can't be read.
  AsItIs = 2,
  // It goes as it is, though it is big: this browser can't make it smaller.
  NotHere = 3,
}
