---
paths:
  - "src/core/chat/**"
  - "src/core/location/**"
  - "src/store/chat/**"
  - "src/store/ui/**"
  - "src/store/thunks/chat/**"
  - "src/store/thunks/pin/**"
  - "src/store/thunks/reaction/**"
  - "src/store/thunks/location/**"
  - "src/features/chat/**"
  - "src/features/location/**"
---

# Messages: replies, edits, pins, reactions, forwarding, locations

- **Replies** (`ReplyLinks`): a reply has `replyTo` (the id it answers), the answered message has `replies`; ids
  travel (`replyTo` on a text, `LocationSignal` or `FileOffer`, in the receiver's ids: `toTheirId`), and each side
  draws the quote from its own chat. A reply to some of a message's words (of a text or a caption) also has `part`
  (`ReplyPart`: a copy of the words and where they start, `at`, in UTF-16 units; it travels next to `replyTo`,
  `replyField`): the words are chosen by selecting them (`SelectionReply`, trimmed; all of it is a reply to the whole
  message), and its quote shows the copy. Of a voice or video message `part` is a stretch of its sound (`TimePart`, ms),
  never words (see speech.md). The chat slice links them as a message joins (`linked`: if the original
  isn't there, it joins as a normal message; a part stays only if `fitsPart`: exactly there in our copy and not all of
  it, else it answers the whole message) and `unlink`s them when either is deleted (the part goes with the link). The
  reply being written is `ui.replying` (`Replying`: the id and the part); whatever is sent next takes it
  (`takeReply`, the part only while it fits). `canReply`: not our files before they are sent, not ours given up on. A
  tap on a part's quote lights its words up (`goTo` with the part, MessageText's `lit`), else the bubble flashes.
  A reply also has `version` (the answered message's edit number then, see Editing; it travels next to `replyTo`).
- **Editing** (`Edits`, `store/thunks/chat/editMessage`): our texts and captions (`canEdit`: not the app's notes, voice
  or video messages, a file without a caption, one shown as forwarded; not in a blocked chat), at any time, no old
  words kept. The menu's Edit puts its words in the box (`ui.editing`: the id, and the box's text from before, given
  back when it ends: ✓, X, Escape, a reply started (`replyStarted`), the message deleted (`deleteMessage`)); starting
  an edit ends a reply for good. ✓ makes an edit (`makeEdit`: the changes, word by word, of identical words next to
  one the first kept) numbered after the last (`edited`, `editedAt`), applied by `messageEdited` (`applyEdit`; changes
  that don't fit, or leave no words, change nothing) and kept in `edits` (`EditStep`) until confirmed: sent now as
  `ControlType.Edit` and by `sendPending` until confirmed (that drops those up to it). `receiveEdit` makes theirs when
  it is the next one; one made already, or whose message isn't here (a message that comes later comes as it is now,
  with `edited` on the Text or FileOffer), changes nothing. Ours that never left (◷) only
  takes the new words: no number, nothing sent. The same step moves the places of the replies to some of its words
  (`movePart`, those not loaded read first: `loadMessages`): a change before them moves them, one after them doesn't,
  one inside them drops `at` (the quote keeps the words; a tap only goes to the message). A reply written before an
  edit came (`version` below `edited`): its part joins without `at` (`linked`), and a reply to the whole message says
  "earlier version". The bubble says "edited" and when (`MessageMeta`).
- **Pins** (`Chat.pins`, `Pins`, `store/thunks/pin`): per chat two lists of message ids, ours alone (`mine`,
  never sent) and the shared ones (`shared`), shown together by `PinBar` (`pinnedMessages`: each once, the chat's
  order, newest first). The two sides' shared lists can differ: only changes travel, never the lists. Pin (the menu,
  `messageActions`' `pinActions`) asks with "Also pin for everyone" only where `pinReach` is `Everyone` (theirs, ours
  ✓✓, our file once Done) and we can send (not blocked); ours on its way (✓) is pinned here at once; ◷, ↻, the app's
  notes and markers can't be pinned. A message in `mine` only also offers Pin for everyone. Unpin takes it out of both
  lists and asks with "Also unpin for everyone" only for a shared pin: the box decides whether the change is sent. A
  change for everyone (`ControlType.Pin` / `Unpin`, the id in their terms: `toTheirId`) waits in `Pins.sending` (the
  last per message) until that same change is confirmed, sent now and by
  `sendPending`, and `connectWaiting` connects for it. `receivePin` changes only our `shared`
  (`peerPinned`: one we don't have, a marker or a note isn't pinned). Deleting a message
  (`messageDeleted`, `peerFileWithdrawn`) takes it out of both lists and its waiting change (`forgetPin`); Delete chat
  takes them all. Saved in the chat's record (`StoredChatInfo.pins`, `chatInfoData`), the pinned messages loaded at
  unlock with the waiting ones (`keepPins` checks what was saved); backups carry `mine` and `shared` (Pins record),
  not the changes still to send.
- **Reactions** (`Reactions` on a text, file or location: `mine`, `theirs`, `telling`; `store/thunks/reaction`): one
  emoji each per message (`isEmoji`), or none. Offered where `canReact` (`pinReach` is `Everyone`) and we can send (not
  blocked): the menu's quick ones and +, the chips, a double tap. Ours (`reactToMessage`, `messageReacted`: the same one
  again changes nothing) goes as the whole reaction, never a change (`ControlType.React`, the id in their terms:
  `toTheirId`, `e` '' for none), and `telling` keeps the message on the waiting list (`needsCare`, either side's
  message) until that same reaction is confirmed (an older one's confirmation leaves a newer one waiting).
  `receiveReaction` (the message loaded first) changes only `theirs` (`peerReacted`: one we don't have, a marker or a
  note gets none). Saved with the message, so backups carry them (`validMessages`); deleting the message takes them;
  forwarding and copying leave them out.
- **Selecting messages** (`ui.picking`, not saved; `selectConversation` ends it): the menu's Select, a long press
  beside a bubble (a finger) or a click beside it (a mouse) starts it (`MessageRow`'s `useRowPress`); then
  any click on a message's line ticks or unticks it and goes no further (no menu, reply, swipe, opening or playing),
  and unticking the last ends it. `PickBar` takes the header's place: Copy (`copyText`: in the chat's order, each
  one's `stampWithZone` and who wrote it (our profile name, else "Me"), then its words or what it holds in brackets;
  the app's notes left out), Forward (only while each `canForward`; `forwardMessages` in the chat's order, one note
  after them), Delete (one question; Delete for everyone only when each is ours, or theirs while they let us, then only
  for those `deletesForEveryone` allows: `deleteMessages`). X, Escape and back end it (`useBackLayers`).
- **Forwarding** (`forwardMessages`, from the message menu's Forward, `PickBar` and `ForwardDialog`): what `canForward`
  allows (not the app's notes, not a file whose content isn't here) goes to Notes and each contact ticked (not blocked)
  as a new message of ours at the end of that chat, sent like any other (`sendMessage` / `sendLocation` with
  `Forwarding`, which leaves `ui.replying` alone; `forwardFile`), with no reply link; a live location goes as its last
  place, once. A forwarded file points to the same content (`shareContent`: the saved row, or this session's file in
  memory), so nothing is copied, and its sender answers `have`. The window's note follows it in each chat as a text of
  its own. The mark (`ForwardMark.forwarded`, only ever `true`; on `Text`, `LocationSignal` and `FileOffer`) is put on
  when the box is ticked and the message is theirs or was forwarded already (`marksForwarded`): never on our own words,
  never who wrote it. The bubble shows "Forwarded" above its content.
- **Locations** (`store/thunks/location`): a `Location` message, sent like a text (`ControlType.Location`,
  resent by `sendPending` until confirmed, in its latest state). For a live one that is its start, with the time left
  (`live`, ms, so clocks needn't agree; 0 if it already ended, then it shows as ended). Once the start is confirmed,
  each move or heartbeat is a `LocationMove` (`moveOurLocation`): id and place only, not in a batch, a lost one replaced
  by the next. An early stop is a `LocationStop` (`stopLiveLocation`), resent until confirmed, while `stopUntil` (until
  the other side would end it anyway). Moves and stops only change their running live location (`runningPeerLocation`):
  an unknown id, another kind, an ended one or a marker is ignored, so a deleted one never comes back. Ours follows
  `watchPosition` (`startLiveLocation`) while the app is open; after a reload it ends (`fromStored`, its stop waiting).
  One shared until stopped (`open`) has its end moved to `LIVE_OPEN_MS` past each move, on both sides, so it lapses
  there if ours goes quiet.
