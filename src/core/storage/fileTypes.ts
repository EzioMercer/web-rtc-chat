import type { StoreKind } from './StoreKind.ts';

// What the page asks of the file worker (see fileStore). Numbers only in memory, still written out like every enum.
export enum FileOp {
  Open = 0,
  Fingerprint = 1,
  Write = 2,
  WritePiece = 3,
  Read = 4,
  Have = 5,
  Copy = 6,
  Owners = 7,
  Remove = 8,
  Close = 9,
}

// A saved content's shape: `count` pieces of FILE_CHUNK bytes, the last one shorter, `size` bytes in all.
export type FileShape = { blob: string; size: number; count: number };

export type FileRequest =
  | { op: FileOp.Open; key: CryptoKey; place: StoreKind; moving: boolean }
  | { op: FileOp.Fingerprint; file: Blob }
  | { op: FileOp.Write; blob: string; file: Blob }
  | { op: FileOp.WritePiece; blob: string; n: number; last: boolean; plain: Uint8Array<ArrayBuffer> }
  | { op: FileOp.Read; shape: FileShape; n: number }
  | { op: FileOp.Have; shape: FileShape; place: StoreKind }
  | { op: FileOp.Copy; shape: FileShape; first: number; count: number }
  | { op: FileOp.Owners; place: StoreKind }
  | { op: FileOp.Remove; place: StoreKind; blobs: string[] }
  | { op: FileOp.Close };

export type FileAnswer = null | number | string | string[] | Uint8Array<ArrayBuffer>;

export type FileMessage = { id: number; request: FileRequest };

export type FileReply = { id: number; answer: FileAnswer } | { id: number; error: string; missing?: boolean };
