import { utf8 } from '../crypto/utf8.ts';

// What a saved file piece is bound to when it is encrypted: its file, its number and whether it is the last one, so a
// piece can't be swapped with another, moved to another file, or a file cut short, without it failing to open. How many
// there are isn't said: a video being made smaller is saved before anyone knows (see createPieceWriter). Nor where it
// is saved, so pieces can move between storages as they are.
export const filePieceContext = (blob: string, n: number, last: boolean) => (
  utf8(`piece\n${blob}\n${n}\n${last ? 'last' : 'more'}`)
);
