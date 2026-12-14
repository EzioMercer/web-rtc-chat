# TODO

Only open items. Everything done is described in the README.

- [ ] Hiding profile info from everyone, one piece at a time (picture, name (first and last together), mood, phone,
  description, birthday (whole)) or all at once with one button; hiding asks their device to remove it (they could
  still keep a copy).
- [ ] Selecting several messages, then: Forward (in their order, one note after them), Delete (Delete for everyone
  offered only when every selected message is ours), or Copy as plain text that shows who wrote each one, to whom and
  when, so it reads clearly when pasted into Notepad or similar.
- [ ] Selecting several chats, then: Delete (not decided what it does), Block, Archive, Mark as read or Snooze.
- [ ] Editing sent messages, with an "edited" mark on the edited bubble. An edit sends the whole new text. Quotes of
  replies to the whole message need nothing: they are drawn from the message as it is. Replies to some of its words
  (`ReplyPart`) keep their copy of the words and never show "edited": each device compares the old and new text (by
  words) and moves `at` in the part replies to it (its `replies`, loading those not loaded): words added before the
  chosen ones move it, words added after change nothing, and of identical words next to them the first is taken. An
  edit that changes anything inside the chosen words drops `at` (then `ReplyPart.at` is optional): the quote still
  shows the old words, and a tap only goes to the message, with nothing lit up.
- [ ] Pinning and unpinning a message, for me or for both of us.
- [ ] Reactions.
- [ ] Read receipts (a double check).
- [ ] Not telling a contact that we read their messages, one way only: they can still tell us.
- [ ] Notes: a chat with yourself.
- [ ] Themes.
- [ ] Settings per contact.
- [ ] A setting "Let contacts delete my messages for everyone" (off: Delete for everyone stays on one's own messages
  only). It needs our choice sent to them (so their question offers it only when it works) and checked on our device
  when a Delete names one of our messages; globally or per contact (see "Settings per contact").
- [ ] A contact's own page (like WhatsApp or Telegram), with links, files and media in tabs. The lists are ready:
  `chatShelves` / `store/chat/shelfMessages` (media, files, voice, links; see `shelfOf`), but only over the loaded
  messages: chats are read in pages, so the whole chat's lists need reading from the saved data (an index of them).
  A file's caption with a link: decide whether the file is also on the links list (`shelfOf` gives one list).
  On it, hiding our profile info from this contact, or showing it to them, one piece at a time, over the choice for
  everyone (see "Hiding profile info").
- [ ] Search in all chats.
- [ ] Notifications inside the app while it is open (no push yet).
- [ ] Sending photos and videos in a lower resolution (the original is not kept).
- [ ] Link previews, if free: a server would fetch the page (and see the link). The sender makes the preview and sends
  it, so the receiver's browser never visits the site.
- [ ] Threads: a message's replies on their own (each message already lists them, `replies`).
- [ ] Video calls showing both cameras and shared screens at once (like Google Meet).
- [ ] Sorting chats into categories or with tags (not decided which).
- [ ] Temporary chats inside the other three protection modes: one chat that saves nothing.
- [ ] A longer relay list with fallback when relays die. It must be the same, in the same order, for everyone, so peers
  still meet on the same relays. Possibly fetched from a source we control, such as a file in this repo.
- [ ] Files confirmed piece by piece: the receiver confirms each 1 MB piece it saved (each has its own fingerprint);
  the sender sends a piece until confirmed, at most 3 times (then the file fails, with Send again), and never again once
  confirmed, even if asked. A broken upload goes on from the first unconfirmed piece at the next connection, and a
  contact whose app never confirms wastes at most a few pieces, not the whole file again and again. The
  half-received file is kept across connections and reloads; a zipped file starts over (it is small).
- [ ] Without WebAssembly (Apple's Lockdown Mode) the passphrase and backups don't work: Argon2id is WebAssembly
  (hash-wasm), so opening or making a backup says "WebAssembly is not supported". A JavaScript Argon2id (slower), or
  saying so plainly and hiding what can't work.
- [ ] Getting a file back from a contact who still has it, when ours is lost.
- [ ] Different accounts on one device.
- [ ] Messages to a contact who is offline while you close the app (today they wait and go only while both apps are
  open at the same time), encrypted.
- [ ] Groups.
- [ ] Channels (need groups).
- [ ] Push notifications when the tab is closed, through a stateless Cloudflare Worker that forwards end-to-end
  encrypted web pushes. Look for a free way to send them.
- [ ] Syncing chats between your own devices automatically, without a backup file (today: a backup file moved by
  hand, one device at a time).
- [ ] Multiple devices per person.
- [ ] Self-hosting: anyone can serve the app on their own site, with their own TURN and Nostr relays, and still reach
  people who use another site. From easiest to hardest:
  - [ ] Build for any address: the path `/web-rtc-chat/` is fixed in the build (vite's `base`); make it a build
    setting or relative.
  - [ ] Own TURN: a setting for the TURN credentials' address (like `worker/`), instead of the built-in one. Each side
    can use its own: one relay path from either side is enough.
  - [ ] Own Nostr relays: a relay list in Settings (see the longer relay list above).
  - [ ] Meeting on each other's relays: an invite carries the inviter's relays, the contact keeps them, and each side
    publishes to the other's relays as well as its own, so two people need no relay in common.
  - [ ] Invites from another site: open an invite link made on someone else's site in your own copy (pasted), so its
    data must not depend on the site it points to.
  - [ ] Different versions talking: people on different sites run different versions, so what apps send needs a
    version and tolerance for older ones (the end of "no backward compatibility" for the protocol).

## Ideas

Not decided yet whether to do them.

- [ ] Feedback: links that open a GitHub Issue (bugs) or Discussion (ideas), filled in; logs are attached by hand,
  the app sends nothing by itself.
- [ ] GIFs: they already play when sent as files. Decide whether a GIF search is worth a third-party server.
