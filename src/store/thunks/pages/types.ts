// One end of the part of a list that is read (see ShelfPart): the message there, its time and its place in the saved
// chat; no place where the whole chat is loaded, as nothing is asked of the saved data then.
export type ShelfEdge = { id: string; at: number; pos: number | null };

// `skipped`: how many messages of the same month as the one at this end are on the list after it, so a grid can keep
// its columns (see MediaGrid).
export type ShelfNewerEdge = ShelfEdge & { skipped: number };

// The part of a list that is read and drawn: everything on it from the message at one end to the one at the other; null
// for an end that is the list's own.
export type ShelfPart = { older: ShelfEdge | null; newer: ShelfNewerEdge | null };
