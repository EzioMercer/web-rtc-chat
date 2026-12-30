# features/search

SearchField (above the chat list; Escape, X or going back empties it), SearchResults (in the list's place while
something is typed: Notes, contacts by name or number, then messages, the nearest to what was typed first
(`core/search`), `SEARCH_PAGE` more as the end comes near; SearchScope's three buttons, All, Text and Voice, once some
voice message has a text, and how many have none yet), FoundRow (one message: its chat, time and the words around the
match, with FoundKind before words that were said: a mark and when; `showInChat` reads that place first, so the chat's
newest aren't seen on the way), FindBar (searching the open chat, in ChatHeader's place, `ui.finding`: the newest found
at once, arrows and Enter to the others, the arrows over the end of the messages by the right thumb, in Conversation's
slot there, where MessageList leaves room for them and hides its own button to the newest; hidden while messages are
selected), SearchInput (what both type in: waits while a character is being put together, as in Chinese), useAnswer
(asks a moment after the last letter, and again when the chats change; stops a search nobody waits for any more, and
lets go of the last answer when the next one takes long). What was gone to is `ui.goal`: MessageList goes there, `litOf`
lights the words up.
