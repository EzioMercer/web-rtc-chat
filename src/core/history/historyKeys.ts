// Where saved chats live. Each chat has a random slot: its messages are rows of the chats' database under it (see
// chatDb), its files' pieces are saved under it here, and the slot list says which contact each slot belongs to.
// Replacing a chat (e.g. from a backup) writes a new slot and then switches the list over in one step, so a closed
// tab never leaves half of one and half of the other.
const pad = (n: number) => String(n).padStart(6, '0');

export const historyKeys = {
  // Contact id -> slot.
  slots: 'slots',
  // What is unread in each chat (see Unread).
  unread: 'unread',
  // The chats' database key (see ensureChatDb).
  dbKey: 'dbkey',
  files: 'file:',
  chunk: (slot: string, id: string, n: number) => `file:${slot}:${id}:${pad(n)}`,
  chunksOf: (slot: string, id: string) => `file:${slot}:${id}:`,
  filesOf: (slot: string) => `file:${slot}:`,
  // The slot a file piece's key belongs to.
  slotOf: (key: string) => key.split(':')[1] ?? '',
  // The file id a file piece's key belongs to.
  fileOf: (key: string) => key.split(':')[2] ?? '',
};
