// What a backup record holds (see writeBackup for their order). Saved as numbers: never change a value; add new
// ones at the end.
export enum RecordType {
  // What the backup contains (BackupInfo).
  Info = 1,
  // One contact and our key for them (ContactRecord).
  Contact = 2,
  // Up to a page of one chat's messages (PageRecord).
  Page = 3,
  // A file message and the content it uses, written before it (FileRecord).
  File = 4,
  // A piece of the content or map piece announced last, as it is.
  Chunk = 5,
  // A piece of the content announced last, zipped.
  ZippedChunk = 6,
  // The last record: without it the file is incomplete.
  End = 7,
  // A file's content, once however many messages use it; it follows in Chunk records (ContentRecord).
  Content = 8,
  // The saved map follows in MapPiece records (MapRecord).
  Map = 9,
  // One piece of the saved map; its bytes, as saved (zipped), follow in Chunk records (MapPieceRecord).
  MapPiece = 10,
  // One chat's pins, after its pages (PinsRecord).
  Pins = 11,
}
