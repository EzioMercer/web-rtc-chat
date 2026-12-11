# TODO

Only open items. Everything done is described in the README.

- [ ] Forwarding a message (text, file, voice or video message, location) to another contact, with a "forwarded"
  mark.
- [ ] After forwarding: a setting, off by default, "Skip files I already have": a file we got from someone else isn't
  downloaded again when another contact sends it (they are told "have it"). Saves time and data for both and traffic
  through the TURN relay, but the sender learns we already had that file, so a contact could test whether we have a
  known one. Its text says so. (Files already exchanged with the same contact skip already: nothing leaks.)
- [ ] Replying to a part of a message's text.
- [ ] A file sent whole again and again stops after a few tries and shows "Not sent": a changed app can always say it
  has nothing (its answers are its own, and the browser tells us only that the bytes left this device), so counting
  is the only guard. Needed once messages wait longer than an hour.
- [ ] Feedback: links that open a GitHub Issue (bugs) or Discussion (ideas), filled in; logs are attached by hand,
  the app sends nothing by itself.
- [ ] GIFs: they already play when sent as files. Decide whether a GIF search is worth a third-party server.
- [ ] Finding a place by its address when sending a location (needs the real map). A search service would see what is
  typed: OpenStreetMap's Nominatim, for example, allows one search a second and no search as you type.
- [ ] Deleting a message on both sides (the other side could still keep a copy). Its replies become normal
  messages on both sides, as Delete for me does on one (see `store/chat/unlink.ts`); a hidden marker keeps a late copy
  out.
- [ ] Hiding profile info one piece at a time, from everyone or per contact; hiding asks their device to remove it
  (they could still keep a copy).
- [ ] Selecting several messages, then: Delete for me, Delete for everyone (needs the item above), or Copy as plain
  text that shows who wrote each one, to whom and when, so it reads clearly when pasted into Notepad or similar.
- [ ] Selecting several chats, then: Delete (not decided what it does), Block, Archive, Mark as read or Snooze.
- [ ] Editing sent messages, with an "edited" mark. Quotes need nothing: they are drawn from the message as it is.
- [ ] Pinning and unpinning a message, for me or for both of us.
- [ ] Reactions.
- [ ] Read receipts (a double check).
- [ ] Not telling a contact that we read their messages, one way only: they can still tell us.
- [ ] Notes: a chat with yourself.
- [ ] Themes.
- [ ] Settings per contact.
- [ ] A contact's own page (like WhatsApp or Telegram), with links, files and media in tabs. The lists are ready:
  `chatShelves` / `store/chat/shelfMessages` (media, files, voice, links; see `shelfOf`), but only over the loaded
  messages: chats are read in pages, so the whole chat's lists need reading from the saved data (an index of them).
  A file's caption with a link: decide whether the file is also on the links list (`shelfOf` gives one list).
- [ ] Search in all chats.
- [ ] Notifications inside the app while it is open (no push yet).
- [ ] Sending photos and videos in a lower resolution (the original is not kept).
- [ ] Link previews, if free: a server would fetch the page (and see the link). The sender makes the preview and sends
  it, so the receiver's browser never visits the site.
- [ ] Loading long chats a part at a time as you scroll, instead of all at start. The database allows reading any part,
  or one message by its id, without the rest (replies need that: linking, unlinking on delete, a tap on a quote).
- [ ] Threads: a message's replies on their own (each message already lists them, `replies`).
- [ ] Video calls showing both cameras and shared screens at once (like Google Meet).
- [ ] Sorting chats into categories or with tags (not decided which).
- [ ] Temporary chats inside the other three protection modes: one chat that saves nothing.
- [ ] A longer relay list with fallback when relays die. It must be the same, in the same order, for everyone, so peers
  still meet on the same relays. Possibly fetched from a source we control, such as a file in this repo.
- [ ] Continuing a broken file upload from where it stopped, instead of starting over: at the next connection the
  receiver says which 1 MB pieces it already saved (each piece has its own fingerprint) and the sender goes on from
  the next. The half-received file is kept across connections and reloads; a zipped file starts over (it is small).
- [ ] Without WebAssembly (Apple's Lockdown Mode) the passphrase and backups don't work: Argon2id is WebAssembly
  (hash-wasm), so opening or making a backup says "WebAssembly is not supported". A JavaScript Argon2id (slower), or
  saying so plainly and hiding what can't work.
- [ ] Getting a file back from a contact who still has it, when ours is lost.
- [ ] Different accounts on one device.
- [ ] Messages to a contact who is offline while you close the app (today they go only while your tab is open, for
  up to an hour), encrypted.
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
