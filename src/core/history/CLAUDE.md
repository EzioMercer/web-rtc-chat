# core/history

shareContent (a forwarded file pointing to the same content); saved chats through `data`: messages as rows
(messageRow; writeMessages: only those that changed, planMessageWrites: places that only grow), files' content kept once per device
(saveFileBytes: fingerprints, attachContent, newContent (content being written that no row names yet), removeLostContent
(what a closed tab left, once the app shows); fileIndex: which content each message has), createPieceWriter (new content
piece by piece, in any order, saved or kept in memory or only checked: ContentSink; then attachWritten),
createContentWriter (on top of it: a received file's bytes as they come), openContent (a file read piece by piece: to be
sent, downloaded, played; blobPieces: the same of a Blob), openFileUrl (an address to show, play or open a file with: a
big video or sound read as it is played, giveAddress; anything else whole, loadFileBlob; isReadWhole: which are), loadHistory, historySaver (debounced, one
queue; read: a read after everything
waiting is saved), mergeRows (rows read put among the loaded messages, the gap marks moved), placedMessages, readChat (a
whole chat, page by page), savedFrom / savedPeriods / savedSpan (dates in the saved data, of a chat or one of its lists), PAGE_MESSAGES, memoryFiles
(this session's files), fileIndex (which content each message has, content by fingerprint, the messages using a content,
a chat's files: each a map of its own, so no question goes through every file; which are still to come from a backup),
loadThumb (a photo's or video's small picture: saved, else made, one at a time, THUMB_MAX_BYTES at most).
For backups: readSavedChat, heldContent (contents a backup being made still reads), restores (which files of which
backup are still to come), attachRestored / keepRestored / dropAwaited / takeAwaited (one of them came, for good or in
memory, never will, came another way), keepAwaited (they stay through a change of protection), contentArrivals (tells
the store). contentAttached: tells who writes speech out that a message got its content
