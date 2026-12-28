---
paths:
  - "src/core/webrtc/**"
  - "src/core/signaling/**"
  - "src/core/nostr/**"
  - "src/core/compression/**"
  - "src/store/thunks/session/**"
  - "src/store/thunks/chat/**"
  - "src/store/thunks/signal/**"
---

# Sending: batches, files, what waits

- **Batches** (`BatchSignal`, `KeptSignal`): everything that changes the chat on their side (texts, locations and
  their stops, files' offers and withdrawals, edits, deletes, pins, reactions, read marks, Delete chat) goes over the
  `control` data channel in numbered batches, never alone: `sendKept` puts it in the session's `outbox`, and
  `sendBatches` sends the outbox once the running code is done, so what is sent in one go (`sendPending`,
  `deleteMessages`) is one batch and a single text waits for nothing; more than `MAX_BATCH_BYTES` goes in several
  (`splitBatches`). They make every change in order (`receiveBatch`, `receiveChange`), save the chat once and **only
  then** answer with one `Ack` and the batch's number (`saveChatNow`): what we show as ✓✓ is on their device for good.
  If anything couldn't be made or saved, there is no Ack. `session.unconfirmed` keeps what each batch carried; the Ack
  takes exactly that off (`batchConfirmed`, `changesDelivered`), so what we changed since (another reaction) still goes.
  Numbers belong to one connection; what wasn't confirmed when it closed goes again as the next one opens
  (`sendPending`, before anything new, so edits never come out of turn), and a copy changes nothing. A new kind of
  change needs only its type in `KeptSignal`, its check in `parseControl`'s `kept`, its case in `receiveChange`, and
  the two halves of waiting to be sent (see What is still to send).
- **Chat text** and everything else on the `control` channel is JSON (`ControlMessage` in `core/webrtc/types.ts`).
  What comes on it goes through `parseControl` first (in `handleControlMessage`): a message that is too long
  (`MAX_CONTROL_CHARS`), of the wrong shape or with a wrong field is dropped whole (in a batch, only the wrong change),
  and handlers trust what they get. A text is at most `MAX_TEXT_CHARS` and never only spaces and new lines
  (`isMessageText`: the composer and `sendMessage` stop there too). Their batches are handled one at a time, in the
  order they came (`peerQueue`). **Files** are each a message of their own: first offered on the control channel
  (`FileOffer`: name, size, type, note, frame, caption, reply; `uploadFile` sends it before anything else, so files sent
  together keep their order), where the receiver puts the message at once (`receiveFileOffer`), then their bytes come on
  a data channel of their own (`sendFile` / `receiveFile`, its first message `FileStart`: the id, the fingerprint,
  `packed`). An offer withdrawn (`FileStop`: missing on the device, too big for the relay, Don't send or Delete before
  it arrived) takes it away on their side, unless it arrived; it is sent until confirmed (`withdraw`, on the failed file
  or on the marker of a deleted one), also before the same file is offered again (Send again). All chosen are offered
  at once, but read, zipped and sent one or two at a time, in their order (`uploadTurn`, `nextUpload`: at most
  `MAX_UPLOADS`, and beside a big one only those up to `SMALL_UPLOAD`), so memory stays small and a break loses only
  what was on its way; the others say "Waiting for its turn" (`FileMessage.queued`) and can still be held back. They show in
  `SendFilesDialog` first, and its caption (`FileMessage.caption`, the same rules as a text, refused whole otherwise;
  never on voice or video messages) goes with the first one that goes, as a reply does (`sendFiles`), in the order
  chosen. A picture's or video's own size (`FileMessage.frame`, `measureFrame` when chosen) goes with the offer, so its
  place in the chat is as big before it comes and nothing moves when it does (`mediaBox`); how it turns out to be when
  shown wins (`frameSeen`), also for one sent or saved without it. A photo or video sent smaller is offered before its
  copy is made, and again after (`making`, see `src/core/media/CLAUDE.md`). Text-like files are zipped first
  (`core/compression/packFile.ts`; a big one in a worker), once their message shows: one that is still too big for the
  relay then says so in its bubble. Over TURN only files up to `TURN_FILE_LIMIT` (10 MB, counted zipped) go, checked on
  both sides. A received file is unzipped and saved as it comes (`createInflater`, `createContentWriter`), never whole
  in memory; its size must be a whole number, and more or fewer bytes than announced (also unzipped) or a wrong
  fingerprint make it damaged and remove what was saved. Out of room: `FileError.NotSaved`. `done` and `have` go only
  once its message is saved too (`confirm` in `receiveFile`), as for a batch: they never send it again.
- **Zipping** (`core/compression`, the browser's own deflate-raw): files as above, the notes sent through relays
  (`sealEnvelope` / `openEnvelope`) and the manual codes. Always before encrypting; unzipping is size-capped.
  Chat text is not zipped: it is too short to gain anything.
- **Voice/video messages** are files with a `note` (type, duration, waveform) in their first message.
- **Sending and deleting** (`store/thunks/chat`): ours is `pending` until confirmed (see Batches), `sent` while the open
  connection took it (cleared by `connectionLost`), `tried` once one did: ◷ / ↻ / ✓ / ✓✓, and a green ✓✓ once read (see
  Read marks; `ui/DeliveryMark`); only ◷ offers "Don't send". `app.online` follows the browser: offline,
  `connectContact` doesn't try; back online and after unlock, `connectWaiting` connects every contact with something
  waiting, and goes on trying those who don't answer (see `.claude/rules/contacts.md`). `sendPending` resends texts,
  locations (a live one's start) and `FileStatus.Waiting` files (`uploadFile`, from the start, bytes saved when chosen),
  until they are confirmed, however long: there is no time after which ours stop going. A file that failed (missing on
  the device, too big for the relay) offers Send again (`sendAgain`, to the end). `deleteMessage` is Delete / "Don't
  send": theirs leaves a `MessageKind.Deleted` marker, so copies are dropped (a file copy is just confirmed), until a
  connection that opened after it has been open `MARKER_KEEP_MS` (`markersAfterOpen`, `markersPassed`: their copies come
  as it opens; a copy of a file waits for its channel, `awaitedFiles`). Ours leaves one only while they must still hear
  of it (`markerLeft`, for one message and for Delete chat alike): a half-sent file taken back (`withdraw`), a live
  location's stop (`stop`, until `until`: their side ends it then anyway), a delete for everyone (`tell`, instead of the
  two). Whatever it has to bring them goes now, or a connection is opened for it (`sendOrConnect`). `deleteMessage(…,
  everyone)` is Delete with "Delete for everyone" ticked (`ConfirmDialog`'s `option`; offered by `deletesForEveryone`:
  ours, and theirs while they let us, at any time, not while blocked): the marker has `tell`, whose
  `ControlType.Delete` (its id in their terms) is sent now and by `sendPending` until confirmed (that takes ours off;
  theirs stays as the usual one); `receiveDelete` runs `deleteMessage` on their side. Nothing shows where it was.
- **Letting them delete ours** (`settings.letDelete`, Settings → Privacy, `LetDeleteSection`, off by default, not in
  backups): `setLetDelete` saves it and tells every connected contact, `sessionOpened` each one as it opens
  (`tellLetDelete`, `ControlType.LetDelete`, never confirmed); they keep it as `Contact.letsDelete` (`receiveLetDelete`),
  only to know what to offer. What counts is `receiveDelete`'s own check, by the setting as it is then: refused, ours
  stays and they aren't told. Delete chat for everyone doesn't ask it (the owner's choice: a whole chat gone changes
  nobody's words).
- **What is still to send** (`waitingSignals`, `store/chat`): everything of a chat they haven't confirmed, as the very
  signals that go, in their order: each message's (`stillToSend`, `core/chat`: a text, location or file not there yet,
  its edits, its reaction, a stop, a withdrawal, a delete), then the changes of the shared pins (`Pins.sending`), then
  what we have read (`Chat.telling`). Nobody keeps this list: it is worked out from the chat, where each change is
  written once, on what it changes. Its three uses: `sendPending` sends all of it as a connection opens; `hasToSend`
  (whether `connectWaiting` connects) asks whether there is any but read marks; and an action writes its change in the
  chat, then calls `sendChange` (or `sendOrConnect` for several), which takes that change from the same list and sends
  it, or opens a connection for it. So what goes at once and what goes again later can't differ, and nothing can wait
  without being sent. Its confirmation is taken off in `changesDeliveredReducer`, a case for each kind. A new kind of
  change needs both halves (`stillToSend` or `waitingSignals`, and its case there); `tests/unit/stillToSend.test.ts` has
  one chat of each kind and checks them (the type check stops until a new one is there). Delete chat for everyone is the
  one thing beside it: it outlives the chat, so it waits with the contact (`Contact.clearChat`, `sendChatDelete`), and
  goes before all of this. It isn't one stored list on purpose: a message must say itself that it waits (◷, ✓, ↻), so a
  list would be a second copy to keep true; and what waits changes with the message (edited before it left, deleted,
  pinned and unpinned, another reaction, moved to the end), which a stored list would have to follow by hand, in every
  action.
- **Waiting list** (`Chat.waiting`): per chat, the ids of the messages that still need something done (`needsCare`:
  anything of it still to send, live locations running, markers, a time not known yet), so nobody goes through a whole
  chat to find them. Every reducer that adds, changes or removes a message puts it on or takes it off (`track`).
  `messagesExpired` (every minute), `waitingSignals`, `connectionLost` and `startLiveLocation` look only at it
  (`waitingMessages`, oldest first). It is saved with the chat's messages in the same write
  (`ChangeType.SetChatInfo`: the chat's own record, `StoredChatInfo`, with what is unread), read back at unlock
  (`keepWaiting`, its messages loaded with it), and worked out from the messages only when a backup is restored
  (`waitingOf`).
