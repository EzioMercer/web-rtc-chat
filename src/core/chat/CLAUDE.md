# core/chat

messages' types (Message, Unread, ForwardMark, …), Chat (everything kept of one chat, in one record: newChat an empty
one, chatOf to read one, `store/chat/chatIn` to change one) and ChatState (every chat by its key), config.ts
(MAX_TEXT_CHARS, NOTES_KEY), newestAt (a chat's
newest message, for the chat list's order), hasContent (whether a file's content is on this device), canForward, marksForwarded, forwardedField, copyText (selected messages as
plain text), isMessageText (what may be a text or a caption), textOf (a text's words or a file's caption), stillToSend
(what a message still has to bring them) and the signals it goes as (locationSignal, fileOffer, pinSignal, seenSignals),
needsCare,
pinReach (how far a message can be pinned), canReact (what can get our reaction), waitingOf, messageIndex and
messageById (the one way to find a message by id), peerMessageId, parseReplyTo, parsePart and fitsPart (a reply's part:
its words exactly there, not all of it), parseFrame (a picture's or video's own size, Frame, as they say it); edits:
canEdit, editedOf, makeEdit (what changed, word by word: EditChange), applyEdit, movePart (a reply's part following its
words); the lists for quick access (a contact's page): Shelf (media, files, voice, links), shelfOf (the one rule of
which list a message is on), findLinks, chatShelves (a chat's lists, worked out once per version of it; the one place to
change when chats are read in pages) and store/chat/shelfMessages to select one; stretchOf (the loaded stretch around a
message, see Chat.gaps)
