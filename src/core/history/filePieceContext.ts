import { utf8 } from '../crypto/utf8.ts';

// What a saved file piece is bound to when it is encrypted: its file, its number and how many there are, so a piece
// can't be swapped with another, moved to another file, or a file cut short, without it failing to open. Nothing
// says where it is saved, so pieces can move between storages as they are.
export const filePieceContext = (blob: string, n: number, count: number) => utf8(`piece\n${blob}\n${n}\n${count}`);
