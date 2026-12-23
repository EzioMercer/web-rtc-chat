// How far what we do in a chat goes (see reachOf).
export enum ChatReach {
  // A blocked contact's: it can be read and changed here, but nothing is written in it.
  Closed,
  // Notes: written, and only ever here.
  Here,
  // Written, and sent to the other side.
  Everyone,
}
