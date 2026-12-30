<img src="public/favicon.svg" width="96" height="96" alt="P2P WebRTC Chat logo">

# web-rtc-chat

A chat, call and file-sharing app that runs entirely in the browser. Two people connect **directly to each other**:
there is no server in the middle that sees or keeps your messages.

Live: https://eziomercer.github.io/web-rtc-chat/

## Features

- 💬 **Private chat**, straight from your browser to theirs. A long message shows its first lines and Show more
- 📞 **Audio and video calls**, with front and back camera; turn your camera on in an audio call too. A call goes on
  while you are in other chats: a bar says so, with mute and hang up, and their video stays in a small window
- 🪟 **A floating window for calls**: their video stays over all other programs, also with the browser minimized. In
  Chrome, Edge and Firefox (151 or newer) on a computer it has mute, camera and hang up too, and Chrome and Edge may
  open it by themselves as you go to another tab. Safari and Chrome on Android float only the video; where the browser
  can't, there is no button for it
- 🖥️ **Screen sharing**
- 🎙️ **Voice and round video messages**: hold the microphone to record, let go to send. Without holding: a click on it
  with a mouse, or Voice message and Video message under the paper clip, then Send
- 📝 **Voice messages as text**: **Show text** (the small T beside a voice or round video message) writes out what is
  said in it, on your device: the sound goes nowhere. The language is recognized by itself, first among those you and
  that contact usually speak; if it is wrong, tap the language under the text and choose another. The first time, the
  app asks before it downloads what it needs (about 40 MB); each further language is one download of about 35 MB, then
  all of it works offline. The text is like any other: select, copy, search, reply. While you listen, the word being
  said is lit up; click a word (with a mouse) or select some, and the sound goes there, never playing by itself.
  **Remove text** takes it away again. The other voice messages are then written out too, newest first, while the app
  is open and nobody is in a call; Settings → **Voice to text** shows how far it is and can pause it, limit it to voice
  messages, turn it off or make it spare the battery, and has the languages. A text is made by a computer: it can be
  wrong
- 📎 **Files of any size**: photos, videos, documents. A tap on the file opens it: photos, videos, sound and PDFs
  in a new tab, anything else is downloaded, also a video your browser can't play (a received web page or SVG picture
  never runs inside the app). A tap beside it, on the bubble, opens its menu: Open, Download, Reply, Forward, Delete.
  A very long file name is cut in the middle, so its end and type still show
- ▶️ **A player for videos and sound**, the same in every browser, in the chat and in a tab of its own: a small picture
  of the moment above the timeline while you point at it or drag, the speed from half to double, the volume, full
  screen, and the browser's small window over your other programs where it has one. By keyboard too: Space, the
  arrows, M for the sound, F for full screen, C for captions
- 🔤 **What is said in a video, as captions**: the button beside the volume (in a narrow player under ⋯) writes out what
  is said in a video or sound file, on your device, as with voice messages, and shows it under the picture, or over it
  in full screen. It begins with the minute you are at and goes on while you watch; it waits for the end of a call, and
  turned off it stops. A film's words are found by the search too, and a tap goes to that moment. ⋯ has their language,
  the message's menu **Remove captions**. Only when you ask: a long film takes some minutes and battery. They don't show
  in the browser's own small window
- 💬 **Captions**: files chosen, pasted or dropped show in a window first, where any can be left out and a caption
  written (what you had typed already is in it). The caption goes with the first file, shown under it, and can be
  copied; a reply to that file quotes it
- 🗜️ **Photos and videos in a lower resolution**: that window also asks **Smaller** or **Original**, and remembers it.
  Smaller is made on your device, with far fewer bytes, and you see how many before you send: a JPEG of 1600 × 1200
  pixels for an ordinary photo, an MP4 of 1280 × 720 for a video. A video is made smaller after you send it: it keeps
  its place in the chat and says how far it is, and the app has to stay open meanwhile. Moving and see-through
  pictures, small files, and videos your browser can't make smaller (none can in Firefox on Android) go as they
  are, and the window says so. The original isn't kept in the chat
- 📍 **Share your location**, once or live, or any place you pick on the map or find by its address. See it on a
  **real map** (from OpenFreeMap, saved on your device and economical with data) or on a drawn one that downloads
  nothing; open it in your maps app with one tap
- 📬 **Time and delivery marks** on every message: ◷ waiting, ↻ sent again, ✓ sent, ✓✓ delivered, a green ✓✓
  read (once it has been on their screen); what waits goes by itself when you're both online, however long that takes
- 🕰️ **The right time**, even when your device's clock is wrong: the app asks big time services for the world's
  time, and a bar says when your device's clock is off. Nobody's clock decides the order of a chat: each message
  joins it when it is written or arrives, so files sent together stay in their order and a wrong clock can't mix
  anything up
- ↩️ **Replies**: answer any message, file, voice message or location; on a phone swipe left (right in Arabic)
  anywhere on its line (no need to reach the bubble), on a computer the arrow beside the bubble, or the menu. A tap
  on the quote shows the message answered. To answer only some of a message's words (or of a file's caption), select
  them: **Reply to selected words** shows above the message field, and the quote shows just those words, on up to
  three lines with a quote mark. A tap on it lights them up in the message, opening Show more if they are under it.
  The phone's or browser's own menu for the selection (Copy, Share…) stays as it is. Select words in the text of a
  voice message, and the reply goes to that part of the sound: your contact gets only its time ("0:42–0:47"), sees
  their own text for it, if they have one, and a tap brings the sound there
- ✏️ **Edit** your texts and your files' captions, from the message's menu, at any time: the bubble says "edited"
  and when, on both sides. A reply to some of its words keeps them and follows them to their new place (a tap still
  lights them up), unless the edit changed those words; a reply to the whole message written before the edit says
  "earlier version". A message that hasn't left your device yet just takes the new words. Only what changed travels,
  and an edit made while your contact is away reaches them once you're connected
- 📌 **Pin** messages, from the message's menu: for you only, or, with **Also pin for everyone** ticked in its
  question, for your contact too. The pins show under the chat's header, newest first ("Pinned message 2 of 3"); a
  tap goes to the message and moves on to the next one. Your own pins and the shared ones show together, each message
  once; your contact's pin or unpin changes only the shared ones. Unpin asks only for a shared pin, whether to unpin
  it for everyone too. Only a message your contact surely has (theirs, or yours with ✓✓) can be pinned for everyone;
  yours on its way (✓) only for you; one not sent yet, not at all. No limit; a pin made while your contact is away
  reaches them once you're connected
- 😀 **React** to a message with an emoji: one of the six at the top of its menu (👍 ❤️ 😂 😮 😢 🙏), or any other
  through **+**, which shows every emoji your device can draw in Unicode's groups (smileys, people, animals, food,
  travel, activities, objects, symbols, flags), with a search by their words in the app's language and in English
  ("cat" finds 🐱 😹 🙀 …). The emojis are text your device draws with its own font: the app keeps no pictures of
  them, and their list and words come from the app's own site, like the rest of the app. A double tap (a double-click on a computer) reacts with ❤️, and again takes it away. You each have
  one reaction per message: choosing another replaces yours, choosing yours again takes it away. Reactions show
  under the message; a tap on yours takes it away, a tap on your contact's reacts with the same. Only a message your
  contact surely has (theirs, or yours with ✓✓) can get one. On a phone, a tap waits a moment before it opens the
  menu, for a second tap: about half a second at first, then as long as your own double taps take (the slowest of
  the last 4, and half as much again, from a quarter of a second to one second). That is kept only until the page is
  reloaded. A reaction made while your contact is away reaches them once you're connected
- ↪️ **Forward** a message, file, voice or video message or location to one or more contacts or to your Notes, with a
  note if you like. It shows as "Forwarded" when someone else wrote it (untick Show as forwarded to send it as your own); it never
  says who wrote it. A live location goes as its last place. A file isn't copied on your device, and isn't sent
  again to the contact who sent it to you
- 🗑️ **Delete** a message, file or location: from your device only, or, with **Delete for everyone** ticked in its
  question, from their device too, at any time; nothing shows where it was. That is for your own messages, and for
  theirs only if they let you: each person chooses who can delete theirs (**Deleting my messages** in Settings →
  Privacy; nobody at first). If they are offline, it goes as soon as you connect again
- ☑️ **Select several messages** (Select in a message's menu, a long press beside a bubble on a phone, a click beside
  it on a computer; then a tap ticks or unticks), then **Copy** them as plain text (each one's time with its
  difference to UTC and who wrote it, then the words, or a file, voice message or location in brackets), **Forward**
  them in their order with one note after them, or **Delete** them (Delete for everyone when they are all yours, or
  theirs too if they allow it).
  Back, Escape or X ends it
- 🚫 **Block a contact** without deleting them: their messages and calls stop reaching you, you never look online to
  them, and they aren't told; unblock any time. Its question can also delete the chat, here or for everyone
- 🔖 **Notes**: a chat with yourself, always the first row of the list. Write texts, add files, voice and video
  messages or a place, forward messages there from any chat, and forward them on to a contact. Reply, edit, pin,
  select and delete work as in any chat. Nothing in it is ever sent, and it can go into your backup
- 👥 **Contacts**: everyone you added, archived and blocked ones too, from A to Z, with a search by name (yours
  for them or their own, accents and capitals don't matter) or phone number; a tap opens the chat
- 📇 **Contact info**: a tap on the name or picture above a chat (or Contact info in its menu) opens the contact's own
  page: their picture, mood, when you were last connected, the name they gave themselves, their description, phone
  number (a tap calls it with your phone) and birthday; everything you can do with them (rename, snooze, block, …) is
  under the three dots. Below, tabs show the photos and videos (small, in a grid), the files, the voice and round video
  messages and the links of your whole chat, however long, month by month, the newest first: open or play them there, or
  go to the message in the chat. A tap on a month's name opens a calendar to go straight to any other month or year. A link shows which site it really goes to; nothing is asked of that site until you tap it
- 🔎 **Search** in all your chats, above the list: contacts by name or number, then messages with what you typed lit up in
  them; a tap opens the chat there. It looks in texts, captions and file names, in Notes, archived and blocked chats
  too, and in what is said in voice messages and videos written out here (then **All**, **Text** and **Voice** choose where to
  look, and a tap also brings the sound to the word found). Type the words or how they begin, in any order: "meet tom" finds "Tomorrow we have a meeting" (but "eeting"
  doesn't). Capitals and accents don't matter, and in Chinese and Japanese any character will do. The messages nearest
  to what you typed come first, however old: whole words, in your order, close together, with the accents you typed;
  of those alike the newest. **Search this chat**, in a chat's header (on a phone under ⋯), goes from one message found
  to the next by time, with arrows by your right thumb
- 💬 **Chats**: the list shows chats with messages, the newest message's chat on top (favourites as their own group
  above the others); a new contact's chat opens by itself, and anyone else is a tap away in Contacts
- ☑️ **Select several chats** (Select in a chat's menu, a long press on a phone, Ctrl-click or Cmd-click on a
  computer; then a tap ticks or unticks), then do to all of them whatever a chat's menu does: mark as read or unread,
  add to or remove from favourites, snooze, archive or unarchive, block or unblock, **Delete chats** (Delete for
  everyone reaches the contacts who aren't blocked) or **Delete contacts**; each asked first where it deletes or blocks.
  Back, Escape or X ends it
- 🧹 **Delete chat** (a contact's menu): its messages and files go from your device and it leaves the list, but the
  contact stays in Contacts. The next message, yours or theirs, brings it back; they aren't told. With **Delete for
  everyone** ticked it deletes all of it, yours and theirs, on their device too (their open chat closes). Block's
  question has the same two boxes: Delete chat, and Delete for everyone under it. **Delete contact** removes the contact from your device
- 🗃️ **Archive a contact** to tidy your list: their chat moves under one "Archived" row that still counts what is
  unread there; messages and calls still come, and they aren't told; unarchive any time
- 🔕 **Snooze a chat** for an hour, 8 hours, a week or until you end it, one chat or several selected: its messages come
  without notifications, its row says until when and its unread count turns grey. Calls still ring, and nobody is told
- 🔔 **Notifications** while the app is open: a sound, the number of unread messages in the tab's title, a banner on a
  phone when the chat list isn't on screen, and your device's own notifications for messages and calls when you are in
  another tab or app (you turn them on). They say only "New message", unless you choose to show names or message text
- 🔵 **Unread chats**: a count on each chat and an "Unread messages" line where you stopped; mark a chat as read,
  or as unread with a dot, or every chat as read at once
- 🟢 **Online and last connected**: "online" while you're connected, then "last connected at 20:13", "yesterday",
  "3 days ago" and so on; an icon shows whether you're connected directly or through the relay
- 📅 **Days**: messages are grouped by day (Today, Yesterday, a weekday, a date), in your own time zone; tap a
  day's label to go to any date in the chat on a calendar where only the days with messages can be chosen (tap its
  title for the months, again for the years)
- 📜 **Long chats open at once**: only the newest messages are read when the app opens; older ones are read as you
  scroll, a screen before you reach them. A reply's quote or a date takes you to a message far back, with a button
  back to the newest
- 🖼️ **Profile**: first and last name, picture, mood (one emoji next to your name), phone number, description and
  birthday, seen only by your contacts. A contact you leave unnamed is shown by the name they gave themselves. You
  choose who sees each part (Settings → Privacy): all your contacts or nobody, except the ones you tick. The devices of
  those who no longer see it remove it
- 🔒 **End-to-end encrypted**: no server ever sees your messages
- 👤 **No account**: no phone number needed, no email, no sign-up
- 💾 **Your chats stay with you**, encrypted on your device
- 📦 **Password-locked backups** to move to a new device
- ➕ **Add a friend in seconds** with a QR code or a link
- ✅ **A safety code of 4 emojis** proves nobody is in the middle
- 🔇 **Echo guard** notices echo in a call and fixes it
- 🪫 **Video nobody looks at isn't sent**, which saves data and battery on both sides
- 🔁 **Reconnects by itself** after a network drop
- 🌐 **17 languages**: English, Arabic (mirrored, right to left), Azerbaijani, Bengali, Chinese (Simplified),
  French, German, Hindi, Italian, Japanese, Korean, Polish, Portuguese (Brazil), Russian, Spanish, Turkish and
  Ukrainian. It starts in your device's language; another is downloaded when you pick it (on the first screen or in
  Settings), then works offline too. Remove the ones you don't need
- 🎨 **Light and dark themes**: as your device is set, or the one you choose (Settings → Appearance), each also in a
  **higher contrast** version with stronger text and clear lines around everything. The maps follow the theme too
- 🖌️ **Your own colour**: one of the ready ones or any you pick (Settings → Appearance). Buttons and your messages are
  exactly that colour (with higher contrast, a stronger shade of it), everything around them is made from it, and the
  text on it can always be read. Or choose **every colour yourself**: save the app's colours to a file, change it in any
  text editor and open it again, or open one a friend made. Only colours are taken from it (it can't load anything or
  change anything else), and the app says what is hard to read with it
- 🧘 **Animations** can be turned off, also in moving pictures (GIFs stay still until you open them); by default as your
  device asks
- ♿ **For everyone**: everything works by keyboard alone (arrows move between messages, in menus, the emojis and the
  calendar; Enter opens a message's menu) and is named for screen readers, which also say new messages and calls as
  they come. Text has at least the contrast WCAG AA asks for (AAA with higher contrast), and follows the text size set
  in your browser
- 🕒 **Your formats**: times, dates and digits as your device writes them, or 24/12 hours, the date's order, Arabic
  or Bengali digits, even your own pattern (like `EEEE, D. MMMM YYYY`), and the week's first day; names always in
  the app's language
- 📱 **Phones and computers**, nothing to install
- ✈️ **Opens offline**: your saved chats are there without internet
- ⚡ **Opens at once**, from the copy of the app on your device. A new version is downloaded in the background and a
  notice says when it is here; it opens with the next reload, never by itself
- 🩹 **Says what went wrong** instead of showing a blank page: when the browser blocks its storage, a part of the app
  can't be downloaded or shown. What can still work does (a call goes on, the words you are writing stay), and the
  details for a bug report can be copied, with no messages, names or keys in them

## Browser support

Chrome and Edge 125 or newer, Firefox 126 or newer, Safari 17.5 or newer. On an iPhone or iPad every browser is Safari
inside, so it needs iOS 17.5 or newer: phones that stop at iOS 16 (iPhone 8 and X) aren't supported. These are the
browsers "widely available" across all engines since May 2024; the list is `browserslist` in package.json, which
the build follows.

## How it works, in simple words

1. **The website is just files.** GitHub Pages serves the HTML, JS and CSS once. It has no backend, database or
   accounts.
2. **Your identity is keys, not an account.** For each contact the app creates a new key pair on your device, so no
   two contacts see the same key and they can't tell they know the same person (unless you add a name, picture,
   mood, phone number, description or birthday: everyone who sees them gets the same ones). There is no sign-up, email, phone
   number or password. You choose how the keys and chats are protected on this device:
   - **passkey:** fingerprint, face or device PIN (recommended);
   - **passphrase;**
   - **no protection;**
   - **temporary:** nothing is saved.
3. **Adding a contact happens once.**
   - You show an invite as a QR code, or send it as a link. It is single-use and expires after 10 minutes.
   - Each invite has a new key for whoever uses it. The link doesn't contain that key, only a hash of it. Your
     friend opens it and sends their new key first; only then does your app reveal yours, and theirs checks it
     against the hash. You accept them.
   - Both screens then show the same **safety code** of 4 emojis. You compare them in person or on a voice call. If
     they match, nobody is in the middle, and you mark the contact as verified.
   - Because each side sends its key before seeing the other's, someone in the middle can't search for a key that
     gives a matching code: they get one blind try, which works 1 time in 4.3 billion. Manual mode shows 6 emojis
     instead, because there that protection is missing.
4. **Finding each other uses Nostr relays.**
   - Browsers can't accept incoming connections, so they need a meeting point. The app uses 4 public
     [Nostr](https://nostr.com/) relays, hardcoded like the STUN server.
   - A relay only passes on the short "here's how to reach me" note needed to start a WebRTC connection.
   - That note is encrypted, signed with your key for that contact and sent from a throwaway key. It goes to a mailbox
     address that changes every day and that only the two of you can compute. Your app asks the relays for today's
     addresses only, and for a few minutes around midnight (UTC) also for the neighbouring day's, so they are rarely
     shown which addresses of two days belong to the same person.
   - The events are *ephemeral*: relays pass them on and needn't store them. Many keep them for a few minutes (up to 5
     in the relay program all four use now), so someone who opens the app just after you tried still finds your note. The
     app ignores one more than 5 minutes old.
5. **Then the browsers connect directly** using WebRTC:
   - text and files travel over data channels;
   - audio and video travel over media tracks.

   After that, relays aren't involved in that conversation. Every time you connect, the two apps also swap a new
   mailbox secret over the direct link, so an old invite or secret stops working.
7. **Your profile goes the same way.** Settings → Profile info: a first and last name (shown to a contact who left you
   unnamed when adding you, and kept up to date; until your first connection they see "New contact"), a picture (a small
   256 px square made from any photo), a mood (one emoji, shown next to your name in their contact list and chat: chosen
   in the same emoji grid as reactions, or any emoji your keyboard has, put in its search), a mobile number (checked for
   its country), a description of up to 150 characters and a birthday (the year is optional), all optional. The number's
   country is guessed on the device from its time zone, nothing is asked of a server. Each time a contact connects, your
   app sends two fingerprints (hashes): one of the picture, one of the name, mood, phone, description and birthday. Only
   for a part that differs do they ask, over the direct link. A change reaches connected contacts right away, the others
   when they connect next. In Settings → Privacy each part (the name is first and last together, the birthday whole)
   is seen by My contacts or by Nobody, except the contacts you tick: with My contacts they are the ones who don't see
   it, with Nobody the only ones who do. To whoever doesn't see it a part is sent as none, so it can't be told from one
   never set, and a contact's device that had it removes it, the same way it follows a removal; it could still have kept
   a copy. Contacts never learn who else sees what. A restored backup shows nobody a part you hid from them.
6. **Chats stay on your device.** Everything is saved encrypted and comes back after a reload, in an SQLite database in
   the browser's private file storage. Private windows of Safari and Firefox give no such storage: there the same
   encrypted database is kept in the browser's IndexedDB, until the window is closed. A browser without WebAssembly
   (Apple's Lockdown Mode turns it off) can't run SQLite, so there the app says that nothing can be saved, and only a
   temporary identity works. With a temporary identity everything lives only in the tab's memory, and so does the manual
   connection's chat. If the saved data can't be opened, the unlock screen says why and nothing is overwritten. The
   app runs in one tab at a time: a second tab waits until the first is closed.
   - **A chat is read in pages.** At the start only each chat's last 50 messages (from the first unread one on, and
     those still waiting to be sent or confirmed) are decrypted into memory; the rest stay on the device, encrypted,
     until you scroll to them or go to a date.
   - **A file is kept once.** The same file, photo or recording sent or received in several chats is saved once on
     the device; deleting the last message that holds it deletes it. A file this contact and you already exchanged
     isn't sent again: it shows at once. One you have from someone else comes like any other, its bytes checked
     against what you have and thrown away (a file whose bytes don't match what it claims to be arrives damaged),
     unless **Skip files I already have** is on (Settings → Privacy, off by default): then it isn't sent either.
   - **A received file is saved as it comes,** piece by piece, so even a very big one never fills the memory. It must
     be exactly the size the sender announced (unzipped too, so a small zipped file can't swell into a huge one) and
     match its fingerprint; otherwise it arrives damaged and what was saved of it is deleted. If the device runs out
     of room, it shows "Not saved".
   - **A big one is used piece by piece too.** Downloading it writes it straight to the disk. In Chrome, Edge and
     other browsers built on Chromium, a big video or sound is decrypted as it plays, also after a jump, so it starts
     at once and never fills the memory. Firefox would keep what it plays that way on the disk, unencrypted, and
     Safari may, so there a video is decrypted whole into memory first.
   - **Sending while they're offline:** a message, location, file or recording waits (◷) and goes by itself when
     you are both online (✓ sent, ✓✓ saved on their device, a green ✓✓ they saw it), however long that takes: there
     is no server to hold it, so it goes the next time both apps are open. Everything that waited (texts, edits,
     deletes, pins, reactions, what you read) goes together, and their app confirms it only once it is saved there. If the connection
     breaks before ✓✓, it shows ↻ and goes again; a file starts over. When the device is back online, the app connects to everyone it
     has something waiting for, and tries again those who don't answer: after 1, 2, then every 4 minutes, every 10 when
     you last connected a day ago or more, every 20 after a week. When they open their app meanwhile, the two usually
     connect at once: it finds your last try waiting, or tries you. A file
     that couldn't be sent (gone from the device, or too big for the relay) offers **Send again**, which puts it at
     the end of the chat.
   - **Order and time:** a message joins the chat at the end when you write it, and theirs when it arrives, with the
     time of that moment; nobody's clock decides where it goes. Files sent together are announced in order on the
     same channel before their bytes, so they stay in the order chosen. Times are the world's, not your device's: the
     app asks Cloudflare, jsDelivr (through Fastly, G-Core and Cloudflare) and timeapi.io at once, at the start, when
     the device is back online, when the device clock jumps (or the device slept) and every 6 hours, leaves out one that
     is far from the others and takes the fastest of the rest, then keeps time with a stopwatch the device clock
     doesn't move.
     The difference to the device clock is saved, so the time is right offline too. If the clock is changed while no
     service can be reached, what is written meanwhile shows the device's time until a service answers; then it
     takes its real time (from the stopwatch, or between the messages around it), so a message written with the clock
     a year ahead goes back to its day. Times are saved as one moment for the whole world (UTC) and shown in your own
     time zone; a day's label shows wherever the day changes.
   - **Delete** removes a message from your device only: the other person keeps theirs. One that never left
     your device (◷) can be held back with **Don't send** (a file already on its way disappears on their side too).
     Deleting your live location stops sharing it. Their deleted message leaves only its id, hidden, until a later
     connection has been open a minute, so a copy they send again (when your ✓✓ was lost) doesn't bring it back.
   - **Delete for everyone** (a box in Delete's question, at any time) deletes it here and asks their device to
     delete it too, as Delete does there: its replies become normal messages, a file stops coming and its content is
     deleted, a live location ends, and nothing shows where it was. It is sent again each time you connect until their
     device confirms it, however long that takes. Their app does it by itself, but a changed app, a screenshot or a
     copy saved elsewhere could still keep it.
   - **Your messages stay unless you say otherwise:** the box is always there on one's own messages, and on the other
     person's only if they let you. **Deleting my messages** (Settings → Privacy) says who can delete yours: My contacts
     or Nobody (at first), except the contacts you tick. Each contact's app is told only what you chose for them, over
     the direct connection, when it opens and when you change it, so it offers only what works. Your app checks it again
     whenever such a request comes: if they can't by then, your message stays, whatever their app was told or tries, and
     they aren't told that it stayed. It isn't in backups, so on a new device nobody can. It is about single messages, as
     one taken out can change what the others mean; deleting the whole chat (below) doesn't ask it.
   - **Delete chat** with **Delete for everyone** ticked (a contact's menu) deletes the chat here, then asks their device to delete all of
     it too, their messages and yours, without asking them (their open chat closes, with what they were writing). The
     request goes first whenever you connect, before anything written after it, and is sent again until confirmed; a
     copy of it sent again deletes nothing new. A message that crosses it on the way can stay on one side.
     **Block** with **Delete chat** and **Delete for everyone** ticked blocks them at once: until their device confirms the deletion, the app
     still connects to them for that alone (nothing else is sent, and nothing of theirs is heard), then the block is
     complete.
   - **Unread:** the app keeps which of their messages was the first you haven't seen. A message is seen once it
     has been on your screen (at least half of it, or half the screen for a tall one), with the chat open and the
     app in view: opening a chat with many unread messages starts at the first, and the ones below are read as you
     scroll to them. The count is their messages from there on, and opening the chat starts at an "Unread messages" line above it. A chat's menu marks it as read
     without opening it, or as unread (a dot, until you open it); the button beside Settings marks every chat as read.
   - **Read:** your contact's app tells yours which of your messages they have seen (by the rule above, or Mark as
     read), and those turn a green ✓✓. What was read while you were apart is told the next time you connect. A blocked
     contact is told nothing. **Read marks** (Settings → Privacy) says who sees that you read theirs: My contacts (at
     first) or Nobody, except the contacts you tick. What you read while someone doesn't see it is never told to them,
     even if you change it later. They aren't told what you chose, and you still see when they read yours. A backup keeps
     your choice.
   - **Last connected:** under a contact's name the chat shows "online" while you're connected, otherwise when you
     were last connected to them: the time today, "yesterday", the number of days within a week, then weeks, months
     and years, counted by the calendar. It is what your device saw, saved only there (renewed every 5 minutes while
     connected), not when they were last online: nothing is sent for it, and the app connects to a contact only when
     there is something to send, their chat is open, or their app has just asked for it.
   - **Blocking** (a contact's menu): a call with them ends and the connection closes. Then the app stops listening
     on their mailboxes and never connects to them, so their notes don't even reach your device, and nothing is sent
     to them: to them you just stay offline (they keep the name and picture they already had, but get no changes).
     What they send meanwhile waits on their side (◷) and arrives only if you unblock them. The chat stays readable,
     but nothing can be sent in it until you unblock them; what of yours was waiting goes then.
     A new invite from them doesn't undo a block. The block is saved with the contact and in backups.
   - **Archiving** (a contact's menu) only tidies your list: the contact moves from it to the archived contacts,
     which one "Archived" row at the top opens, with the unread messages of all of them counted on it (or a dot when
     one is marked as unread). Nothing else changes: their messages and calls come as before (a call still rings),
     a new message doesn't take them out of the archive, and nothing is sent to them. A favourite stays one and is
     back among the favourites when unarchived. Archiving is saved with the contact and in backups, and a new invite
     from them doesn't undo it.
   - **Snoozing** (a contact's menu) is only on your device too: nothing is sent to them. When it ends is saved with the
     contact and in backups, and a new invite from them doesn't undo it.
   - **Notifications** (Settings → Notifications) are made on your device while the app is open: no server sends them,
     so none come once it is closed, and phones soon pause an app that isn't on screen. Your device's own
     notifications are off until you turn them on, as the device may keep them for a while outside the app's
     encryption. They go when the message is read or deleted, and when the app is locked or opened again. By default
     nothing shows whose message or call it is, nor its text: **Show names** and **Show message text** are off. There
     is no sound for a message during a call. These choices are per device, and never in a backup.

Some networks block direct connections. Then the browsers send their (still end-to-end encrypted) traffic through
a **TURN relay** on Cloudflare instead. It can't read anything and stores nothing. The connection log button in the chat
then shows a cloud instead of a link. While on the relay, video quality is lowered and files (also voice and video messages) can be up to 10 MB,
to save traffic. Every 5 minutes the app looks for a
direct path again and moves to it when it works. During a call this is done with care, because a direct path can
work for a moment only and take the call down with it: the app opens a second, direct-only connection next to the
relay one and tests it for 10 seconds. Only if it holds does the call move over, and the relay connection stays open
(idle) for 30 more seconds: if the direct one breaks in that time, the call goes straight back. If no direct path
works, the call stays on the relay, which gets fresh credentials so a long call doesn't drop. If an open connection loses its path (for example, Wi-Fi drops),
the app searches for a new one right away, direct or through TURN. The request goes through the Nostr relays,
because the broken connection can't carry it (the app checks its connections to them first, as those often broke too).
If nothing is found within 15 seconds, it reconnects from scratch.

**Video you don't look at isn't sent.** When their video has been out of sight for 10 seconds in a call (another tab or
app is in front, the screen is off, or you closed the small video in another chat), your app asks the other one to stop
sending its camera or screen; the sound goes on, and the picture is back within a moment of you looking again. The
floating window counts as looking, and so does the browser's own, where it tells the app about it. The other person's
app doesn't show them any of this, but they could find out that way whether you are looking. It is on by default;
Settings → Calls turns it off.

A **manual mode** is still there (Settings → Connections → Connect manually). Two people copy connection codes to
each other by hand, without contacts or relays.

**Maps.** A location's bubble always shows a drawn map: made-up streets around a pin, nothing downloaded. Settings →
Maps chooses what the location windows show: that drawn map (the default; a tap on a bubble opens your maps app) or
the real map (a tap opens it in the app, with **Open in a maps app** a tap away). Until you choose, the send window
says the map is drawn, with a link to the real one.

- **The real map** comes from OpenFreeMap (OpenStreetMap data, drawn by MapLibre, whose code downloads only when
  the real map is on). It comes in pieces on OpenFreeMap's own grid, about 2 km across at street level. The first time
  you open it, the world's first levels (countries, seas, big cities: about 30 MB) come once; then only the pieces of
  the places you look at: the 9 around a place, the wider ones above them for zooming out, and while you move the
  map, the pieces coming onto the screen and one row ahead. Each piece is zipped and encrypted on your device and
  never downloaded again, unless the map on screen is renewed. While the world comes, a line says how many megabytes
  are in.
- **Simple colours**, like the maps people know: pale land, white streets, yellow main roads, blue water, green parks.
  With the dark theme or higher contrast, the same pieces are drawn in that theme's colours (nothing more is
  downloaded).
- **One date per screen.** Pieces from different months may not meet at their edges, so a screen never mixes them:
  when a newer piece joins older ones, or the screen's map is over a month old and a newer one is out, every piece on
  the screen is downloaded again and they are swapped at once. The corner says the date of the map you see, above the
  credit to OpenFreeMap, OpenMapTiles and OpenStreetMap (always shown, as their terms ask). Nothing is updated in the
  background, so no data goes on places you don't look at.
- **Tidy by itself.** Pieces you haven't looked at for a month are removed (the world's first levels stay).
  Settings → Maps shows how much is saved and deletes it.
- **Offline**, the saved pieces show, and where a closer one is missing, the nearest wider one; one line on the map
  says so. Offline before anything was saved, or on a device without WebGL, the drawn map shows instead, with a line
  saying why. Failed downloads wait before trying again: seconds, then minutes.
- **On the map:** at most one place per person: the one you tapped, and the other person's live location while it
  runs (yours only while you share it live there). A live one shows the person's picture, or their first letter, and
  glides as it moves and the map follows it; after you
  move the map by hand, a button brings it back. A rough place has a circle around it. Pinch or two-finger scroll
  zooms, a drag moves the map.
- **Sending:** one **Location** item. Its window keeps watching where you are while it is open, so the place gets more
  accurate as you wait, and the newest one goes. With the real map, move the map by hand to send any place under the
  pin; the map's button brings you back. Or **find a place** by its address or name: type it and press Search (or
  Enter), and up to 10 places come, nearest first, each with how far it is from you in a straight line (worked out on
  your device); a tap flies the map there, and that place is what goes. Places near the map come first, far ones
  are found too. **Share live location** turns it into the live one: for 15 minutes, 30
  minutes, 1 hour or **until you stop**. One until you stop runs on the other side for 5 minutes past each update (they
  come at least every 30 seconds), so it ends there by itself if your app closes.

## Why it is safe and private

- **End-to-end encrypted, always.** WebRTC can't send anything unencrypted:
  - data channels use DTLS;
  - audio and video use SRTP.

  The encryption keys are created inside each browser for each connection and never leave it.
- **Nobody can pretend to be your contact.**
  - Every connection request is signed with the sender's key for you, and the app drops anything not signed by the
    contact you saved.
  - The request carries the certificate fingerprint of the direct connection, so a relay can't swap in its own.
  - The safety code proves that the keys are the right ones.
- **Relays see almost nothing.** They see encrypted, throwaway-signed notes addressed to random-looking mailboxes
  that change daily. They don't see who talks to whom, or any content, and the four the app uses forget the notes within
  minutes. One that kept them would hold only encrypted text.
- **Messages never touch a server.** No server or relay ever stores (or sees) them. Only your own device keeps
  them, and only encrypted.
  - What is saved: your contact list (names, their profiles, both public keys, mailbox secrets), your private key for
    each contact, your settings, your profile (name, picture, mood, phone number, description, birthday, and which
    of them are hidden), your messages, the files of your chats (files, voice and video messages), the texts of voice
    messages and the languages downloaded to write them, what is unread,
    which messages are pinned, the reactions, which messages still wait to be sent or confirmed and, with the real map on, the map pieces you looked at (each
    under a random name, so storage doesn't show which places).
  - Where: in one SQLite database in the browser's private file storage (OPFS), its whole file encrypted, 4 KB at a
    time, with ChaCha20-Poly1305 by [SQLite3 Multiple Ciphers](https://utelle.github.io/SQLite3MultipleCiphers/) (MIT
    and public domain, built into the app), under a random key saved encrypted with the data key below. A changed
    byte makes that part unreadable instead of wrong. The app sends it only fixed queries: what a message or a contact
    contains is always passed as a value, never written into a query. Where the browser gives no file storage (private
    windows of Safari and Firefox), the same encrypted file is kept in IndexedDB, 4 KB at a time.
  - For the search, the same encrypted file has a list of the words in your messages, and in the texts of voice
    messages, in alphabetical order, with which messages have each. Searching happens only on your device, and nothing you search for is saved or sent.
  - What you delete, and the words an edit takes out, are wiped from that file at once, and from its list of words too.
  - Files are saved apart from the rows, in 1 MB encrypted pieces: one file per content in the private file storage,
    named by a random id, or in IndexedDB. A content's fingerprint (a hash, to find a file already kept) is saved only
    inside the encrypted database. So is a small copy of each photo and video (320 pixels) that a contact's Media tab
    showed: made on your device, never sent or put in a backup, and deleted with its file.
  - All of it is encrypted (AES-GCM, or the database's own cipher) with a random data key. The data key is encrypted
    with your passkey or passphrase key; changing the protection only encrypts the data key again. With "no
    protection" the key that opens it is saved right next to it, so anyone with a copy of the browser's files can read
    everything. **Delete identity, contacts and chats** (Settings → Chats and backup) deletes both databases and every
    saved file.
  - Only the app's language and appearance (theme, colour, contrast, animations), if you chose them, are saved
    unencrypted, because the first screen needs them before unlocking. They are the app's settings, nothing you wrote
    (of a colour file, only its colours). So is the list of languages downloaded to the device.
    The language files come from the app's own site (GitHub Pages), like the rest of the app, so it can see which
    one was downloaded; nothing is sent anywhere else.
  - Each saved record and piece is bound to its place, so they can't be swapped around. A saved file is decrypted
    only when it scrolls into view, a big video (in Chrome and Edge) only as it plays.
  - Browsers may delete a site's data when the device runs low on space. The app asks the browser to keep it
    ("persistent storage"); installed apps usually get that. Safari on iPhone and iPad deletes the data of sites
    not visited for 7 days, unless the app is added to the Home Screen. Keep a backup.
- **A reply leaves no quote behind.** It sends the id of the message it answers, and each side draws the quote from
  its own chat. A reply to some of a message's words also sends a copy of those words and where they start: both
  sides already have them, and each checks that they are exactly there in its own copy of the message, or the reply
  answers the whole message. When the message answered is deleted (Delete deletes it here only, Delete for
  everyone on both sides), the replies to it become normal messages, and the copied words go with the quote.
- **An edit keeps no old words.** Only the new words are kept, on both devices, with the number of edits and when
  the last one was made or came; the old ones are gone. What travels is what changed (where, the words taken out and
  the words put in), kept on your device only until your contact confirms it. A reply to some words keeps its own copy
  of them, as before.
- **A pin is only an id.** Pinning for everyone sends the id of the message and whether it is pinned or unpinned,
  nothing else; your own pins are never sent. Each device keeps its own list of the shared pins, so the two can differ
  (an unpin for you only, or two changes crossing on the way).
- **Reading sends only ids.** When you have seen their messages, your app sends your contact the ids of those,
  nothing else: not when, nor for how long. Your device keeps the ids only until theirs confirms them; theirs keeps
  the mark with each message. Settings → Privacy turns it off, for everyone or for the contacts you choose. A blocked
  contact is told nothing.
- **A reaction is only an emoji.** Reacting sends the id of the message and your emoji (or none, once taken away),
  nothing else. Your device keeps your reaction and theirs with the message, and both go when it is deleted.
- **Forwarding says nothing about who wrote it.** A forwarded message is a new message of yours: only the word
  "Forwarded" goes with it (your app says so, and nobody can check it), never the name of the person who wrote it,
  nor when. Nothing can stop a forward, here or anywhere: what you send can always be passed on or copied.
- **Nobody learns which files you have.** A file you got from someone else still comes in full when another contact
  sends it, so they can't tell you had it. **Skip files I already have** (Settings → Privacy, off by default) saves that
  time and data, but then the sender learns you already had the file, so a contact could send a known file to check.
  A file you and that contact already exchanged is never sent twice: that tells them nothing new.
- **Photos and videos don't say where they were taken, unless they go as they are.** Phones often write the place, the
  time and the phone's model into them, unseen, and whoever gets the file can read them. One sent **Smaller** is made
  anew, without any of that; a video that can't be made smaller after all isn't sent. **Original**, and those the
  window says stay as they are (small ones, moving or see-through pictures, videos your browser can't make smaller), go
  exactly as they are, with whatever is written in them.
- **Locations stay between the two of you.** A shared place goes over the direct connection like a message. The
  map in the chat is drawn by the app (made-up streets, no map pictures are loaded), so no map service learns the
  place. Only the app you open it in (or share it to) gets it. Only the latest spot of a live location is kept, not the
  way it went.

  With the real map on (Settings → Maps), the map pieces for the area you look at are downloaded from OpenFreeMap.
  They can see which area is shown, when, and your IP address, but not who sent the location or why. The pieces are
  saved on your device, encrypted like your chats. Pieces you haven't looked at for a month are removed by
  themselves. What OpenFreeMap does with what it sees is up to them: their [terms](https://openfreemap.org/tos/) and
  [privacy policy](https://openfreemap.org/privacy/) apply. With the drawn map (the default), nothing is downloaded.

  **Finding a place by its address** (with the real map) asks Nominatim, OpenStreetMap's search, run by the
  OpenStreetMap Foundation, only when you press Search: never while you type. It gets the words, the app's language
  and a rough area around the map's centre (a box about 100 km across, snapped to a grid, so it says roughly which
  city, as your IP address does, never the spot), so places near you come first. It also sees your IP address and
  the site's address (the referrer, as its [usage policy](https://operations.osmfoundation.org/policies/nominatim/)
  asks, so a busy copy of the app can be told apart from others), but not who you send the place to. Its answers are
  kept only in the open tab, so the same search isn't asked twice; searches go at most one a second. Its
  [privacy policy](https://osmfoundation.org/wiki/Privacy_Policy) applies.
- **Voice messages and captions are written out only on your device.** Neither the sound nor the text is ever sent,
  also not to the person you talk to. What does it is downloaded once you agreed: the engine from the app's own site, and
  its files (which language is spoken, where somebody speaks, and one per language or a few) from
  [Hugging Face](https://huggingface.co/TelegramMessenger/TinyASR). They can see your IP address and which languages
  you download, not a word of your messages; no cookie and no address of the page goes with it. They are asked again
  only when you add a language or look at the list of them. The app checks each file against the fingerprint in their
  list, which finds a damaged download; that the list itself is right, it has to believe. The files and the texts are
  saved encrypted, like your chats, and "Remove text", "Remove captions", "Delete all texts" and the bin beside a
  language delete them.
  Their [privacy policy](https://huggingface.co/privacy) applies.
- **No accounts, analytics, trackers or third-party scripts.**

## Backups

Settings → Chats and backup → Back up writes a `.p2pchat` file with your contacts (and their profiles), your keys for
them, your own profile and your chats (with their pins and reactions). Restore there (or "Restore from a backup file" on the first screen) brings them back, on this device or another one.

- **You choose what goes in:** text only or with media, for all chats or each chat on its own, and chats to leave
  out; and the saved map (off unless you tick it). The dialog shows the size and time for each choice. Settings
  aren't in a backup, as they belong to the device, but for one: who sees that you read their
  messages. For someone you already have on the device, a restore can only turn that off, never on.
- **Each file once.** A file held by several messages, in one chat or many, is in the backup once. A restore saves it
  once too, and keeps a file the device already has only once.
- **Locked with its own password.** A random key encrypts the file, and the password (through Argon2id, like the
  passphrase) encrypts that key. It works on any device, whatever protection either device uses. Before a backup,
  the app asks for the passkey or passphrase again, so someone holding your unlocked phone can't take your chats.
- **Nothing can be changed unnoticed.** Every piece of the file is encrypted together with its place in it, and both
  its text and the whole file end with a mark. A file whose text part is changed, reordered or cut off is refused; damage
  further on costs only the files it is in, and the app says which aren't here.
- **The texts of voice messages** come along with the sound they are of. The languages don't: a restored device
  downloads the ones it needs.
- **Small.** Messages and text-like files are zipped before they are encrypted. Photos, videos and voice are
  compressed already, so they go in as they are.
- **Big backups don't fill the memory.** The app's service worker streams the file to disk piece by piece. Without
  it, for example in some private windows, the file is built in memory.
- **Made while you go on.** A backup holds your chats as they were the moment you pressed Back up. The app stays
  online and usable: what is written, received, changed or deleted after that moment isn't in the backup (a file
  deleted meanwhile still is), and a small bar above the chats shows how far it is and can stop it. Close the tab before
  it is done, and the file is incomplete.
- **Text first, then the files.** The text of all chats comes first in the file. While it is restored, the app is
  covered and offline, so nothing changes halfway. Then the app opens, and the files come one after another while you
  use it, newest first; a file not here yet says so in its bubble.
- **Interrupted?** If the tab closes, the device is full or you stop it, the files that came stay, and the others say
  in their bubbles that they aren't restored yet. Choose the same backup again (Settings → Chats and backup shows which
  one) and only the missing files come: your messages stay as they are.
- **Restoring adds and replaces.** A chat from the backup replaces the same chat on the device; others are added;
  chats only on the device stay. A saved map is joined to the device's, the newer of each piece kept. Your picture, and your name, mood, phone number, description and birthday, come back from the backup only
  if the device has none, hidden as they were in it. If a
  different contact here has the same name, you choose: keep this device's, the backup's, or both. The text of a restore is all or nothing:
  it is read and checked whole first, and only then switched in at once.
- **One device at a time.** A restored device has the same keys as the one the backup came from. There is no
  automatic sync: if both are open, both answer your contacts and the chats split between them.
- **An old backup on a new device can't reach everyone.** The mailbox secret you share with a contact changes each
  time you connect (see above), and a backup holds the one of its day. A contact you connected with after making it is
  restored with your chat, but the two of you find each other again only with a new invite. On the same device nothing
  is lost: a restore keeps the newer secret.

### What it does *not* protect against

- **Skipping the safety check.** If someone intercepted the invite link and used it first, they could pose as your
  contact. Comparing the safety code catches this, but only if people actually compare it.
- **A weak backup password.** Anyone with the backup file can try passwords offline. Argon2id makes each guess
  slow, but a short password can still be found: use the suggested words.
- **A compromised device.** Malware that can read your screen, keyboard or memory can read anything while the app
  is unlocked. With "no protection", it can also copy your keys from disk. No app can defend against that.
- **IP addresses.** The other person sees your IP address when the connection is direct. Relays, the STUN server
  and the TURN relay see it too, as any website would, and so does OpenFreeMap with the real map on, Nominatim
  when you search for an address, and Hugging Face when you download a language for voice messages as text or captions. So do the time
  services (Cloudflare, jsDelivr's Fastly, G-Core and Cloudflare, and timeapi.io) when the app asks them the time:
  the request carries nothing else. Relays can also see *when* your app is online.
- **Availability.** If all 4 relays are down or block the app, contacts can't find each other. The manual mode
  still works. If no time service can be reached, the app goes by the device's clock (with the difference it last
  knew) and corrects what it wrote meanwhile once one answers.
- **The code you download.** You trust that the files served from GitHub Pages are the ones in this repository.
