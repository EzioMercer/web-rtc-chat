// Where a received file's bytes go as they arrive (see createContentWriter).
export enum ContentSink {
  // Saved piece by piece on the device.
  Store = 0,
  // Kept in memory: a temporary identity, or the manual connection, saves nothing.
  Memory = 1,
  // Nowhere: content this device already has, whose fingerprint is only checked.
  Discard = 2,
}
