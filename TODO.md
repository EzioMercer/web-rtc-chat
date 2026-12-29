# TODO

Only open items. Everything done is described in the README.

- [ ] Translating messages on the device, offline (also the text of voice messages and videos, once there is one), with
  Firefox's models ([Mozilla](https://github.com/mozilla/translations), MPL 2.0) and their engine, Bergamot
  (WebAssembly). Not tried out yet. Google's offline translation (ML Kit) is only for Android and iPhone apps, and the
  translator built into Chrome and Edge isn't in Firefox and Safari.
  - Every language of the app has models, to and from English only: 14 to 49 MB for each direction. Between two others
    it goes through English: two downloads, and some quality lost.
  - Downloaded once, after asking, from Mozilla (its list with sizes and fingerprints can be read by a web page), then
    kept for offline use and deleted in Settings. README and the legal text must say what Mozilla sees: the IP address
    and which languages, never any text.
- [ ] Big videos played piece by piece in Firefox and Safari too: today they are whole in memory there (`giveAddress`).
  Tried out: Mediabunny (already here) repacks the pieces as they are needed, and a MediaSource (ManagedMediaSource in
  Safari) takes them from memory. An MP4, MOV and WebM played and jumped that way in Firefox, with nothing on the disk
  (from an address Firefox puts all of it there, unencrypted), and in WebKit. What stays whole: what can't be repacked
  (AVI, WAV) and codecs the browser doesn't take that way.
  - In Safari a video filmed upright lies on its side that way (WebKit doesn't read its turn): turned by us in the
    chat, but probably not in the iPhone's own full screen, so those are better whole. Try it on a real iPhone.
  - Safari gives its player a folder on the disk for any address, a `blob:` too, so for today's way as well: look on a
    Mac at what ends up there.
- [ ] A player of our own for video and sound files, in the chat and in their tab, instead of the browser's (voice and
  round video messages have ours already).
  - A small picture of the frame above the timeline while pointing at it or dragging (the browsers' players show it only
    in the big picture, while dragging), read from the saved pieces as it is needed.
  - Videos filmed upright turned by us, so they could play piece by piece in Safari too (see above), with a full screen
    of our own that fills the app's window, as the iPhone's would probably show them on their side. Try it on a real
    iPhone first.
  - Everything the browser's has: play, timeline, volume, full screen, by keyboard and for screen readers too.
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
