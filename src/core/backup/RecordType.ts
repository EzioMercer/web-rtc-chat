// What a backup record holds (see writeBackup for their order). Saved as numbers: never change a value; add new
// ones at the end (4 was used by an older layout).
export enum RecordType {
  // What the backup contains (BackupInfo).
  Info = 1,
  // One contact and our key for them (ContactRecord).
  Contact = 2,
  // Up to a page of one chat's messages (PageRecord).
  Page = 3,
  // A piece of the content or map piece announced last, as it is.
  Chunk = 5,
  // A piece of the content announced last, zipped.
  ZippedChunk = 6,
  // The last record: without it the file is incomplete (EndRecord).
  End = 7,
  // The bytes of one of the contents listed before follow in Chunk records (ContentRecord).
  Content = 8,
  // The saved map follows in MapPiece records (MapRecord).
  Map = 9,
  // One piece of the saved map; its bytes, as saved (zipped), follow in Chunk records (MapPieceRecord).
  MapPiece = 10,
  // One chat's pins, after its pages (PinsRecord).
  Pins = 11,
  // Which content each file message of a chat has (FilesRecord).
  Files = 12,
  // The files' contents that come after the text, each once however many messages use it (ContentsRecord).
  Contents = 13,
  // The text is complete: everything a restore needs before the app opens is before this record (EndRecord).
  TextEnd = 14,
  // The content announced last couldn't be read when the backup was made: it isn't in it (ContentRecord).
  Lost = 15,
  // What is said in some of the contents, written out (SpeechRecord).
  Speech = 16,
}
