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
  comes from the other side (`saveChatNow`, before it is confirmed) is saved at once (`historySaver.saveNow`); `writeMessages` writes only the
  messages whose objects changed (the store never mutates in place) and save differently (`sameStored`: `sent`, a
  file's progress and its `url` aren't saved), each a row (`id`, `pos`, `at`, `data`) of its chat; it only ever
  looks at loaded messages (`historySaver.adopt`: a page read is saved as it is). A new or moved message gets a `pos`
  after the chat's last (messages only join at the end, see Order and time), so no other row is rewritten. The engine
  is chosen when the identity is made (SQLite if it starts in time) and saved in kv (`store`); SQLite's key is random,
  sealed under the data key (`dbkey`). Saved data that can't be opened stops the unlock with the reason. Until every
  chat was read this session (`historyState.loaded`), nothing about the chats is written: if loading fails, the app
  opens with empty chats and `notice.notLoaded` in each. Files are saved on `fileCompleted` from `memoryFiles`. A
  saved file has `url: null`; `useFileUrl` decrypts one with something to show (`previewOf`: a picture, video, sound or
  voice message) near the screen and frees it far from it, unless it is being played; any other is only checked
  (`hasFileContent`). Peer message and file ids are
  prefixed `p.` (`peerMessageId`), so they can't collide with ours and repeats are dropped after a reload too.
- **Files kept once** (`saveFileBytes`): a content's fingerprint is the SHA-256 of its 1 MB pieces' SHA-256s
  (`fingerprints`, `createFingerprinter` as bytes come), saved only inside the encrypted rows (`BlobRow.hash`). Same
  fingerprint and size: the message only points to it (`Attach`); otherwise the content is written first, then its
  row, and content no row names (`newContent`: not one still being written) is removed once the app shows after an
  unlock (`removeLostContent`, in the queue of file writes). The last message that names a content deletes it. Every
  file is sent with its fingerprint (`FileMeta.hash`, `fileFingerprint`) and waits for `go` or `have`: the receiver
  (once a copy it may have and the message it answers are loaded: `loadMessages`) answers `have` when this contact and
  we already exchanged it (`exchanged`: only this chat's messages with that content, from `fileIndex.messagesWith`), or
  when it has the content from anywhere and "Skip files I already have" is on (`settings.skipKnownFiles`, off by
  default: the sender then learns we had it), and `go` otherwise; content we have from elsewhere otherwise still comes,
  checked against the fingerprint and thrown away (`discard`), and a mismatch arrives damaged.
- **Backups** (`core/backup`, `store/thunks/backup`): `goOffline` (calls, connections and relays stop; `app.paused`
  blocks new ones) → write or read the file → `goOnline`; chats are written from the saved data (`readChat`). The file:
  magic, format (`BACKUP_FORMAT`; any other is refused), a plain header (Argon2id salt, the backup key encrypted with
  the password), then records (Info, Contact… (Notes have none), per chat: Content + Chunk… before the first File that
  uses it, File (which content), Page…, Pins; then, if ticked, Map and MapPiece + Chunk…; End), each encrypted with its
  index and type bound in. A content held by several messages is in the file once. A restore writes the content
  (deduplicated against the device and the backup) and map pieces first, then switches rows, contacts and the map's list
  in one `data.write`; on the setup screen the new identity is created first and saved only then. A contact restored
  over itself keeps the mailbox secrets of whichever connected last (`keepReachable`): each connection swaps them, and
  with old ones neither side finds the other.
