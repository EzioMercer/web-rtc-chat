---
paths:
  - "src/core/storage/**"
  - "src/core/history/**"
  - "src/core/backup/**"
  - "src/core/identity/**"
  - "src/features/backup/**"
  - "src/store/persistence.ts"
  - "src/store/thunks/backup/**"
  - "src/store/thunks/app/**"
---

# Saved data and backups

- **Vault key:** `vault.vaultKey` is a random data key; `StoredMeta.dataKey` keeps it encrypted with the passkey,
  passphrase or device key. Changing protection only re-encrypts that (`changeProtection`).
- **Saved chats** (`core/history`): `persistence.ts` schedules a save of each chat whose messages, waiting list or
  unread changed, whatever the action (no list of actions to keep up to date), `SAVE_DELAY_MS` after it, so what
  follows is the same write; what we write or change ourselves, that it left, what we have seen (`isOurs`), and what
  comes from the other side (`saveChatNow`, before it is confirmed) is saved at once (`historySaver.saveNow`);
  `writeMessages` writes only the messages whose objects changed (the store never mutates in place) and save differently
  (`sameStored`: `sent`, a file's progress and its `url` aren't saved), each a row (`messageRow`: `id`, `pos`, `at`,
  `shelves`, `data`) of its chat; SQLite numbers it by its time (`num`, see `core/search`); it only ever looks at loaded messages (`historySaver.adopt`: a page read is saved as
  it is). A new or moved message gets a `pos` after the chat's last (messages only join at the end, see Order and time),
  so no other row is rewritten. It is SQLite everywhere; where its file is kept (`StorePlace`, see `core/storage`) is
  chosen when the identity is made and saved in kv (`store`). Its key is random, sealed under the data key (`dbkey`).
  Saved data that can't be opened stops the unlock with the reason. Until every chat was read this session
  (`historyState.loaded`), nothing about the chats is written: if loading fails, the app opens with empty chats and
  `notice.notLoaded` in each. Files are saved on `fileCompleted` from `memoryFiles`. A saved file has `url: null`;
  `useFileUrl` decrypts one with something to show (`previewOf`: a picture, video, sound or voice message) near the
  screen and frees it far from it, unless it is being played (over `WHOLE_MAX_BYTES`, a video or sound only as it is
  played: `openFileUrl`, `giveAddress`; its plain bytes must never get to the disk, so look before a player gets an
  address in another browser); any other is only checked (`hasFileContent`). Peer message
  and file ids are prefixed `p.` (`peerMessageId`), so they can't collide with
  ours and repeats are dropped after a reload too.
- **A chat's lists** (`Shelf`: media, files, voice, links): a row says which it is on (`shelves`, a bit each, from
  `shelvesOf`), and SQLite has a partial index of each list only, so a page of one is as quick in any chat, either way
  (`loadShelfOlder`, `loadShelfNewer`) or up to a month (`loadShelfUntil`). Each message read is on its own among the
  loaded ones; the part's ends (`ShelfEdge`) say which of them to show, as one loaded by chance may have others missing
  beside it. Media shows small pictures (`loadThumb`): made when first wanted, saved by content (`PutThumb`), gone with
  it (`DeleteBlob`), never in a backup.
- **Files kept once** (`saveFileBytes`): a content's fingerprint is the SHA-256 of its 1 MB pieces' SHA-256s
  (`fingerprints`, `createPieceWriter` as pieces come), saved only inside the encrypted rows (`BlobRow.hash`). Same
  fingerprint and size: the message only points to it (`Attach`); otherwise the content is written first, then its
  row, and content no row names (`newContent`: not one still being written) is removed once the app shows after an
  unlock (`removeLostContent`, in the queue of file writes). The last message that names a content deletes it. Every file is
  sent with its fingerprint (`FileMeta.hash`, `fileFingerprint`) and waits for `go` or `have`: the receiver (once a
  copy it may have and the message it answers are loaded: `loadMessages`) answers `have`
  when this contact and we already exchanged it (`exchanged`: only this chat's messages with that content, from
  `fileIndex.messagesWith`), or when it has the content from anywhere and "Skip files I already have" is on
  (`settings.skipKnownFiles`, off by default: the sender then learns we had it), and `go` otherwise; content we have
  from elsewhere otherwise still comes, checked against the fingerprint and thrown away (`discard`), and a mismatch
  arrives damaged.
- **The backup file** (`core/backup`): magic, format (`BACKUP_FORMAT`; any other is refused), a plain header (Argon2id
  salt, the backup key encrypted with the password), then records, each encrypted with its index and type bound in. All
  text first: Info (its random `id`, how long the text is), Contact… (Notes have none), per chat Page…, Pins and Files…
  (which content each message has), then Speech… (what is said in a content, or that its text was removed), Contents… (each one's size and fingerprint), `TextEnd`; then the files' bytes,
  newest first (Content + Chunk…, or Lost for one that couldn't be read), if ticked the map (Map, MapPiece +
  Chunk…), End. A content is in the file once, under a number.
- **Making one** (`exportBackup`) goes on in the background, online, one job at a time (`backupRun`, `state.backup.job`,
  the sidebar's BackupJob bar): `collectBackup` reads, behind every write asked for before, the chats' rows (kept zipped
  in memory) and which contents they use, so the backup is the chats as they were at that moment. The contents are read
  as they are written, `PIECES_AHEAD` prepared at once; `heldContent` keeps the bytes of one deleted meanwhile until the
  backup is done.
- **Restoring** has two halves. `importBackup`: covered and offline (`goOffline`: calls, connections and relays stop,
  `app.paused` blocks new ones; `goOnline` after), `restoreText` reads and checks everything up to `TextEnd`, then
  switches messages, contacts, the files' rows and the list of what is still to come (`restores`) in one `data.write`;
  on the setup screen the new identity is created first and saved only then. `bringFiles`: the app opens and is used
  while `restoreFiles` goes on through the same file. A content is attached to its messages once it is whole and matches
  its fingerprint, so stopping at any moment leaves only whole files.
- **Still to come** (`fileIndex.toCome`, `isAwaited`): a row whose bytes aren't here. Such a file can be deleted (then
  it isn't brought any more) but not opened, forwarded or sent (ours still waiting go once it is here: `filesArrived`),
  is never offered as one we `have`, and the same content coming another way settles it (`takeAwaited`).
  `state.backup.awaited` tells the bubbles, `missing` Settings. The same backup chosen again is known by its `id`, and
  `bringMissing` steps over the text and brings only what `restores` still lists. While a job runs, the protection can't
  change between a temporary identity and a saved one, and Delete everything stops the job first.
- A contact restored over itself keeps the mailbox secrets of whichever connected last (`keepReachable`): each
  connection swaps them, and with old ones neither side finds the other.
