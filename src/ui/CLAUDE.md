# ui

Reusable building blocks. Look here before writing a new button, dialog or field. Button, IconButton (caption: a short
word under the circle, as in the call panel; Floating: over what scrolls under it; Media: over a video), Icon (+ paths.ts: every icon), Dialog (the browser's own <dialog>,
showModal: a tap beside, Escape, Android's back or X closes it; busy while working: nothing closes it;
closeButton={false} when its own buttons have Cancel; onBack for a window that replaces another: ← returns, X closes
both; a popup over another window gets only X; `actions`: buttons before the X; openWindows, useTopWindow: which are
open, for what must be seen over them), ConfirmDialog (a yes/no question, with an `option` under it such as a checkbox:
never the browser's confirm/alert/prompt), TextField (its `error` said with it; `autoComplete`: AutoComplete,
so password managers know a field), Select (the browser's own list, drawn like our fields), CodeField, CopyButton,
SegmentedControl (radio or tabs; as tabs, `panel` is what they show: role="tabpanel", tabId), Checkbox, Menu and
MenuItem (every small menu, in a popover: the focus goes in, arrows, Home, End and letters move it, Escape gives it
back; placeMenu; in its button's own window), PlayMark (play turning into pause), MenuButton (a round button that opens one), Marked (a text with some of its letters lit up), Hidden (words only for screen readers) with announce (said now, wherever the focus is), Status (a line
that comes and goes, "Nothing found", said when it does), ErrorText (what went wrong, said at once), EmojiPicker (every
emoji in Unicode's groups and order, only those this device draws (drawableEmojis), tabs that jump to a group and follow
the scroll, a search by their words in the app's language and English, an emoji put in the search picked at once; loaded
when opened), MediaVideo (shows a MediaStream, never heard) and MediaSound (its sound), QrCode, QrScanner (the browser's own code reader where it reads QR
codes, else jsQR: loadQrReader; only the square shown is looked through: scanArea), Logo, Avatar (a picture, letter or
icon), MessageMeta (a message's time and DeliveryMark, in the bubble's corner), Picture (a picture sent or about to be:
with animations off, the first frame of one that moves), Rich (a translated sentence with a link, button or bold word
inside it, put where each language's {placeholder} is), Spinner, Calendar (a month's days in weeks from the first
weekday of Formats; its title opens the year's months, theirs the years; only the days, months and years given can be
chosen; `by` Month: a month is what is chosen), PartBoundary (around a part the rest can do without: one that can't be drawn takes only its own place, with
Try again, Reload and the details for a bug report; `keep`: what must stay in reach), WindowBoundary (the same around a
window), ErrorBoundary (what both are made of), Later (something from a file loaded when needed: `onDemand`), LaterWindow
(a window from one, in its own boundary: Loading… only when it takes a while), Notice (a small box under the chat list,
with buttons if any: the update notice, and the clock notice, which stays until the device clock is fixed),
BackgroundBar (a line of text with a bar under it, above the chats: something going on while the app is used)
