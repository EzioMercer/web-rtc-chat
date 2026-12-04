// The saved chats as this tab has them. Memory only.
export const historyState = {
  // Whether every saved chat was read this session. Until then nothing about the chats is written (see
  // historySaver): a chat that failed to load must not be replaced by an empty one.
  loaded: false,
};
