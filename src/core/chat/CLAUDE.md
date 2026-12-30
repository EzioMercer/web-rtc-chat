# core/chat

messages' types (Message, Unread, ForwardMark, …), Chat (everything kept of one chat, in one record: newChat an empty
one, chatOf to read one, `store/chat/chatIn` to change one) and ChatState (every chat by its key), config.ts
(MAX_TEXT_CHARS, NOTES_KEY), newestAt (a chat's newest message, for the chat list's order), hasContent (whether a file's
content is on this device), canForward, marksForwarded, forwardedField, copyText (selected messages as plain text),
isMessageText (what may be a text or a caption), textOf (a text's words or a file's caption), stillToSend (what a
message still has to bring them) and the signals it goes as (locationSignal, fileOffer, pinSignal, seenSignals),
needsCare, pinReach (how far a message can be pinned), canReact (what can get our reaction), waitingOf, messageIndex and
messageById (the one way to find a message by id), peerMessageId, parseReplyTo, parsePart and fitsPart (a reply's part:
its words exactly there, not all of it, WordsPart; or a stretch of a voice or video message's sound, TimePart:
isTimePart), spokenOf (what is said in its sound, if written out here) and wordsOf (its text, or that), parseFrame (a
picture's or video's own size, Frame, as they say it); edits: canEdit, editedOf, makeEdit (what changed, word by word:
EditChange), applyEdit, movePart (a reply's part following its words); the lists for quick access (a contact's page):
Shelf (media, files, voice, links), shelvesOf (the one rule of which lists a message is on, also saved with it),
findLinks, chatShelves (the loaded messages of each list, worked out once per version of a chat) and
store/chat/shelfMessages to select one (store/thunks/pages reads the rest); linkAddress (where a written link goes, null
when it isn't a web page); stretchOf (the loaded stretch around a message, see Chat.gaps)
