// Files already in a chat whose smaller copy is still being made (see finishSmaller), by memoryFileKey, and how to stop
// that: deleting the message does.
export const unfinished = new Map<string, () => void>();
