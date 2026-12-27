# features/notifications

What is new, told while the app is open. News (drawn in Messenger; everything below hangs on it), useArrivals (the one
place that knows what came: arrivedSince, what comes within GATHER_MS together; a restore isn't news), useAnnouncements
(new messages, the app's notes and calls said to screen readers), useNotifications (a sound, and NewsBanner while the
chat list isn't on screen: one banner, however many come), useTitleCount ("(3)" in the browser's tab), chatName (whose
chat a key is).

Never two ways at once: someone in the app (`isInFront`) gets the banner and our sound, someone elsewhere the system's
notification (useSystemNews: one for all messages, following what is deleted or read; useCallNotice: a ringing call,
then answered or missed), or only the sound when it is off or not allowed. core/notifications shows them through the
service worker, and hears a tap on one. They hold only the words shown, as the system keeps them outside our encryption;
initApp closes what an earlier page left.

What is worth a notification is `newsIn` (their messages, not the app's notes, nothing from a snoozed chat, in the order
they came), what is left to tell of it `stillNew` (not what was deleted, seen or snoozed since), and what it says
`newsWords` (only how many, unless `settings.notifications` says `names` or `text`): a new way of telling goes by the
same three. Only ids are kept (NewsItem), so an edited or deleted message is never told as it was. No sound in a call
(core/sound/soundEngine). NewsBanner is drawn inside the open window, if any (`openWindows`: the rest of the page is out
of reach then), goes by itself (BANNER_MS), and follows a finger that swipes it away (useSwipeAway).
