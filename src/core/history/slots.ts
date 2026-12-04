// Contact id -> the slot its saved chat lives in (see historyKeys). Memory copy of the saved list; `version` counts
// changes and `saved` is the version last written.
export const slots = {
  map: new Map<string, string>(),
  // Whether `map` is the saved list and every chat in it was read this session. Until then nothing about the chats
  // is written (see slotListWrites): a list or chat that failed to load must not replace the saved one.
  loaded: false,
  version: 0,
  saved: 0,
};
