import type { StorePlace } from './StorePlace.ts';

// What the page asks of the file worker (see fileStore). Numbers only in memory, still written out like every enum.
export enum FileOp {
  Open = 0,
  Fingerprint = 1,
  Write = 2,
  WritePiece = 3,
  Read = 4,
  Have = 5,
  Owners = 6,
  Remove = 7,
}

// A saved content's shape: `count` pieces of FILE_CHUNK bytes, the last one shorter, `size` bytes in all.
export type FileShape = { blob: string; size: number; count: number };

export type FileRequest =
  | { op: FileOp.Open; key: CryptoKey; place: StorePlace }
  | { op: FileOp.Fingerprint; file: Blob }
  | { op: FileOp.Write; blob: string; file: Blob }
  | { op: FileOp.WritePiece; blob: string; n: number; last: boolean; plain: Uint8Array<ArrayBuffer> }
  | { op: FileOp.Read; shape: FileShape; n: number }
  | { op: FileOp.Have; shape: FileShape }
  | { op: FileOp.Owners }
  | { op: FileOp.Remove; blobs: string[] };

export type FileAnswer = null | number | string | string[] | Uint8Array<ArrayBuffer>;

export type FileMessage = { id: number; request: FileRequest };

export type FileReply = { id: number; answer: FileAnswer } | { id: number; error: string; missing?: boolean };
