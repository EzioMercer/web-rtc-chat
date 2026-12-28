---
paths:
  - "src/core/contacts/**"
  - "src/core/profile/**"
  - "src/features/contacts/**"
  - "src/features/notes/**"
  - "src/features/settings/**"
  - "src/store/contacts/**"
  - "src/store/profile/**"
  - "src/store/thunks/contact/**"
  - "src/store/thunks/profile/**"
---

# Contacts, the chat list, profiles, Notes

- **Trying someone who isn't there** (`connectWaiting`, looked at every `RETRY_CHECK_MS`): whoever something waits for,
  and the open chat, is asked again `retryPause` after the last try (`tries`: how many, when, whether a relay took it),
  one every `RETRY_SPREAD_MS`; a connection that opens and opening the chat start it anew. The pauses fit how long
  relays keep a note: their app, opened up to 5 minutes later, still gets ours. If it is `OfferAge.Old` by then (we
  stopped waiting for that answer), it asks us instead (`receiveOffer`), as we do when an answer comes too late
  (`receiveAnswer`).
- **Last connected** (`Contact.lastConnected`, `noteConnected`): set when a contact's connection opens, when it
  closes, and every `LAST_CONNECTED_EVERY_MS` while open (from `watchPaths`' minute check), saved with the contacts.
  The header shows "online" or `formatLastConnected` (calendar days, weeks, months, years). Only what this device
  saw: nothing is sent for it.
- **Mailbox secret** (`Contact.secrets`, those we listen on, and `sendSecret`, the one we send to): swapped each time a
  contact's connection opens, in three steps (`startRotation`, `receiveRotate`). Each side says its step only once what
  it means is saved here (`sendRotate`), or an app closed right then would come back to a mailbox the other no longer
  uses: they could never find each other again. A secret they haven't confirmed is proposed again, not a newer one, so
  the one they may use stays among those we listen on (`MAX_SECRETS`), however often it breaks there.
- **Profile** (`store/thunks/profile`): ours (first and last name, picture, mood as one emoji, phone as
  "+994501234567", description, birthday as "2001-02-28" or "--02-28" without the year) is in the `profile` slice,
  saved like the settings but put in backups (Info record). When a contact's connection opens, or we change ours, we
  send two hashes (`ControlType.Profile`): the picture's, and the rest's together (`profileInfo`). For each that
  differs they ask by that hash (`ProfileAsk`) and we send that part. Both go by `shownProfile`: a part this contact
  doesn't see (`seesPart`) is sent as none, so their device removes it as it does a removal and can't tell it from one
  never set. Who sees it (Settings → Privacy, `ProfilePart`: the name is first and last together) is a choice for
  everyone (`ProfileState.hidden`: Nobody, else My contacts) and each contact's exceptions, of each choice its own, so
  changing the choice shows nobody a part by accident: `Contact.hiddenParts` (with My contacts) and `shownParts` (with
  Nobody). `setHidden` tells everyone connected, `setExceptions` those it changed for, the others hear it when they
  connect. Kept by a new invite from them (`saveContact`). A restore takes the backup's choice and exceptions only with
  the parts it brings back (`restoredParts`, `restoredProfile`, `restoredExceptions`), and never shows a contact a part
  that where it comes from didn't show them. Theirs is `Contact.firstName` / `lastName` /
  `picture` / `mood` / `phone` / `about` / `birthday`, all shown on their page; the mood also after their name in the
  contact list and the chat header. `Contact.name` is ours for them, '' when we left it empty: then their own name is shown (`shownName`;
  `contactName` says "New contact" until it comes).
- **A contact's page** (`ContactDialog`, `ui.contactPage`, not saved): opened from the chat's header or a chat's menu,
  drawn by `Messenger`, not by what opened it: archiving moves or removes the contact's row, and the page must stay. The
  same actions as the menu's (`useContactActions`); deleting the contact closes it. The phone rules (libphonenumber) are
  loaded only by a page with a number (`usePhoneText`). Its lists (`ContactShelf`, see A chat's lists in storage.md) show
  the newest first, from the store, under the names of their months, and open files as the chat does (`useFileUrl`,
  `openFile`). Only the part around the screen is read and drawn (`ShelfPart`, `useShelf`): a page more as an end comes
  near, what is over `SHELF_KEPT` away let go of; a month's name opens the calendar, which goes to another without
  reading what is between. What is on screen stays there by hand (`useShelfScroll`), and a grid's columns too
  (`skipped`). Show in chat (`showInChat`, the search's results go the same way) closes the page and leaves the message
  in `ui.goal` for the chat's list, which goes there with the focus. A link shows the site the browser would go to
  (`linkAddress`), not only what was written.
- **Selecting chats** (`ui.chatPicking`, not saved; starting it ends `ui.picking` and the other way round): a chat
  menu's Select, a long press on a row (a finger, `HOLD_MS`) or a Ctrl- or Cmd-click starts it; then a tap on a row
  ticks or unticks it and opens nothing, and unticking the last ends it. Only the list shown counts (the archived
  view or the other): the Archived row and the archived view's back button wait meanwhile. `ChatPickBar` takes the
  sidebar header's place with everything a chat's menu does (`contactActions`, `useContactActions`, shared with
  `ContactMenu`): an action that turns something on (favourite, snooze, archive, block) while any lacks it, for those;
  its opposite once all have it; Contact info and Rename for one only. Each question names the chat when there is one and counts them
  otherwise (plural forms). Anything done, X, Escape and back end it (`useBackLayers`).
- **Blocking** (`blockContact` / `unblockContact`, `Contact.blocked`, `isBlocked`): ends a call and closes the
  connection (`disconnectContact`, shared with `deleteContact`), then `refreshMailboxes` skips their mailboxes and
  `connectContact` returns at once; `handleSignal` and `sessionOpened` drop what slips through (`isCutOff`). Nothing
  is sent to them, but for the request of Block with Delete chat and Delete for everyone ticked (Delete chat alone: `blockContact`, then
  `removeChat`): while `Contact.clearChat` waits, `isCutOff`
  is false, so they are still listened to and connected to, `sessionOpened` sends only the request,
  `handleControlMessage` hears only `Ack` (and Sdp, Ice), and `chatDeleteConfirmed` then closes the connection. The chat shows a bar with Unblock instead of the composer (`Conversation`'s `closed`), and its messages offer
  neither Reply nor Send again. Kept by a new invite from them (`saveContact`) and in backups.
- **Archiving** (`Contact.archived`, `archivedSet`, from the contact's menu): only the list changes. `ContactList`
  leaves archived contacts out and shows `ArchivedRow` (their unread counts together, `useArchivedUnread`); it opens
  them in the sidebar (`ui.archiveOpen`, not saved; `useBackFromArchive` gives it a history entry under a chat's, so
  the back gesture closes the chat first). Messages, calls and unread work as before; nothing is sent. Kept by a new
  invite from them (`saveContact`) and in backups.
- **Snoozing** (`Contact.snoozedUntil`, `snoozedSet`, `SnoozeDialog`, from the contact's menu, for one or several):
  ask `isSnoozed(contact, now())`, never the field alone: a snooze ends by itself, with nothing changed in the store,
  and one until we end it is `NO_END`. Components ask with `useSnoozeTime`, which draws them again when the next one
  ends. Calls ring, unread is counted (in grey: `UnreadBadge`'s `quiet`; the Archived row's once every unread chat in it
  is snoozed), nothing is sent. Kept by a new invite from them (`saveContact`) and in backups.
- **Chat list and Contacts:** the sidebar (`ContactList`) lists chats, not contacts: a contact's row shows only while
  their chat has messages (`hasMessages`: a deleted message's marker doesn't count) or is open. `chatList` orders
  them by their newest message (`newestAt`, newest first; the open one without messages on top), favourites as their
  own group above the others; nothing is saved for the order, and rows can't be dragged. Everyone is in
  Contacts (`ContactsDialog`), which opens their chat; a new contact's chat opens by itself after the invite
  (`acceptRequest`, `acceptReceivedInvite`). **Delete chat** (`removeChat`, the contact's menu, asked first) closes
  the chat if open and deletes its messages (`clearConversation`: files coming or going stop too), and the reply being
  written, so it leaves the list; the next message either way brings it back. No flag is saved for it, and nothing is
  sent. With **Delete for everyone** ticked in its question (`deleteChatForEveryone`; `block` when both boxes are ticked in Block's) it
  does that, then `ControlType.ChatDelete` with a request id kept in `Contact.clearChat` until confirmed
  (`chatDeleteConfirmed`); `sessionOpened` sends it first (`sendChatDelete`), before anything
  written after it. `receiveChatDelete` runs `removeChat` on their side, theirs and ours, without asking, and keeps
  the request's id (`Contact.clearedBy`) so a copy sent again deletes nothing new.
- **Notes** (`NOTES_KEY`, `features/notes`): the chat with yourself, a key of its own like the manual connection's, not
  a contact: no keys, no mailbox, never a connection. It is saved like a contact's chat: whatever saves, loads or reads
  saved chats asks `isSavedChat` (Notes or a contact), never the contacts' list, and `loadHistory` must be given it
  (it deletes the saved chats it isn't given). `reachOf` says how far what is done in a chat goes (`ChatReach`: `Closed`
  for a blocked contact, `Here` for Notes, `Everyone`); the menus, questions and marks go by it. What is added there is
  done at once: texts and places never `pending`, files `Done`, so nothing waits (`needsCare`), nothing connects, there
  is no delivery mark; an edit only changes the words (no number, no "edited"), a pin is ours alone, deleting leaves no
  marker, no reactions, no live location. `NotesRow` is always the list's first row, also while empty, with no menu, and
  can't be selected with other chats; the header's Delete all notes (`clearNotes`) empties it. Forwarding offers it
  first, but from Notes itself. In a backup it is `BackupInfo.notes` (it has no Contact record), left out when empty; a
  restore replaces the device's (the window says so), and no contact in a backup may have its id (`validContact`).
