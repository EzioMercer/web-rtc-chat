# features/chat

ChatPane, Conversation, ChatHeader (its buttons as `actions`: on a narrow screen with calls, the others are in a ⋯
menu), ForwardDialog (Notes and contacts ticked, a note, Show as forwarded), Composer (its ComposerHandle: files dropped
on the Conversation; the text being written kept per chat while another one is open, `ui.drafts`, never saved, forgotten
with the chat: `chatForgotten`), MessageBox (the box a text or caption is written in: grows, Enter sends with a
keyboard), SendFilesDialog (files chosen, pasted or dropped before they go: each can be left out; the composer's text is
their caption; with photos or videos, Smaller or Original, useSmaller: what each becomes, see core/media), FileBubble (a
tap on the file: openFile, a new tab only for the types viewableType allows and a video or sound canPlay says this
browser plays, with the app's player, features/player, as in the bubble; else downloadFile, a big one piece by piece;
beside it, on the bubble: the menu with Open, Download, Reply, Forward, Delete; useFileUrl: a saved file with something
to show, previewOf, is read near the screen, OPEN_AHEAD, and let go of far from it, KEEP_NEAR; mediaBox: a picture's or
video's place, by its own size, FileMessage.frame: as big while it is coming or closed; shortFileName: a name over 100
characters cut in the middle, its end and extension kept, with Show more under it), MessageText (a text over
LONG_TEXT_LINES lines shows them and Show more; its words marked data-text; `lit`: a part gone to, a reply's or the
words searched for (`litOf`), Show more opened for it), ShowMore (the button for both), useSeenOnScreen (their messages
on screen in a visible tab are seen: SEEN_SHARE of them), useChatPages (MessageList's loaded stretch, pages read
PRELOAD_SCREENS early, the scroll kept, goTo with a part to light up, also from outside the chat, `ui.goal`; toNewest),
DateDialog (a day label's calendar: chatSpan, chatPeriods; `shelf`: by month, of a list on a contact's page), ReplyQuote
(one line; a part: a quote mark, in a bubble up to three lines; of a sound: its time, QuoteTime, and our own words for
it, quotedPart; "earlier version" for a reply written before an edit), ReplyBar, EditBar (in its place while one of ours
is edited, `ui.editing`: the Composer's box holds its words, ✓ saves), PinBar (the pinned messages under the header,
pinnedMessages: our own and the shared ones, each once, newest first, a line each in a window of PIN_MARKS that slides
with the one shown; a tap goes there and moves on; drawn by MessageList into Conversation's slot under the header, above
the banners), Reactions (the chips under a message: a tap on ours takes it away, on theirs reacts the same),
ReactionDialog (the EmojiPicker, from the menu's +), MessageMenu (the quick reactions, QUICK_REACTIONS, above the
actions), MessageList (the messages by day, listMarks; useMessageMenu: the menu open, and the double tap: a tap's menu
waits doubleTaps.wait() for a second tap, which reacts with DOUBLE_TAP_REACTION; doubleClick: the browser's own, also a
slower one by the system's setting, which makes the wait grow; doubleTaps: the last DOUBLE_TAPS_KEPT, in memory only;
useMessageActions: what the menu's choices do, and the window one opens, MessageQuestion: DeleteDialog, PinDialog,
ForwardDialog, ReactionDialog), MessageRow (one message's line, drawn again only when something of its own changes:
MessageBubble, MessageContent, MessageSide's buttons beside it; useRowPress: taps, the right button, holding, useHold,
and the swipe to reply, useSwipeReply, which moves the bubble straight from the finger; RowActs: what a line asks of the
list, the same functions every time), PickBar (in the header's place while messages are selected, `ui.picking`: Copy
(copyText), Forward, Delete), SelectionReply (Reply to selected words above the field while words of one message are
selected: selectedWords reads the selection, trimPart; of a sound's text chosenPart makes the time of them; kept from
pointerdown, as a phone's tap can clear the selection before the click; words under it, as on the newest message's last
line, move up above it, the list making room at its end while it shows), config.ts
