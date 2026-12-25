# TODO

Only open items. Everything done is described in the README.

- [ ] A colour file, for those who want to choose more than one colour: "Save these colours" (one file with every name and
  its value now: the core colours, then each theme's, as in `src/styles`) and "Open a colour file". Only names we know
  and plain colours are read from it, never run as CSS (a stranger's file could load pictures from their server or hide
  a warning); only what differs from ours is kept, a name we don't know is said and skipped, and words that are hard to
  read are warned about. The Appearance window keeps our own colours, so there is always a way back.
- [ ] Settings per contact.
- [ ] A setting "Let contacts delete my messages for everyone" (off: Delete for everyone stays on one's own messages
  only). It needs our choice sent to them (so their question offers it only when it works) and checked on our device
  when a Delete names one of our messages; globally or per contact (see "Settings per contact").
- [ ] A contact's own page (like WhatsApp or Telegram), with links, files and media in tabs. The lists are ready:
  `chatShelves` / `store/chat/shelfMessages` (media, files, voice, links; see `shelfOf`), but only over the loaded
  messages: chats are read in pages, so the whole chat's lists need reading from the saved data (an index of them).
  A file's caption with a link: decide whether the file is also on the links list (`shelfOf` gives one list).
  On it, hiding our profile info from this contact, or showing it to them, one piece at a time, over the choice for
  everyone (Profile info's Hidden from contacts).
- [ ] Search in all chats.
- [ ] Notifications inside the app while it is open (no push yet), and snoozing a chat's (one or several selected).
- [ ] Sending photos and videos in a lower resolution (the original is not kept).
- [ ] Big files never whole in memory: a video or sound near the screen, a file downloaded or opened in a tab, and one
  saved earlier that is sent are read whole today (`loadFileBlob`). They are saved in 1 MB pieces already, so only the
  pieces asked for need decrypting. Watching and listening: the player asks the worker (`public/sw.js`) for a range
  (Safari insists on ranges), which gets those pieces from the page. Downloading: piece by piece, as a backup is
  (`openStreamDownload`). Pictures stay whole (the browser needs all of one to draw it), and without a worker (the
  first moments, a full reload) it is as today.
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
- [ ] Getting a file back when ours is lost: from our own backup (restoring it over the same chat doesn't bring back a
  file whose message is still there), or from a contact who still has it.
- [ ] A backup restored on a new device reaches every contact: today not those we connected with after making it (the
  mailbox secret changes at each connection), who need a new invite. To be fixed: a second mailbox that never changes,
  worked out from the two sides' keys for each other, only to find each other again. The promise that an old secret
  stops working doesn't hold for it, so nothing but that may go through it, and README says so.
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
