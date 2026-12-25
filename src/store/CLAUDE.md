# store

Redux: one folder per slice (app, contacts, sessions, chat, call, invites, manual, ui, settings, profile, backup,
theme), thunks/<area>/ for everything with side effects (thunks/pin/: pinMessage, unpinMessage, receivePin;
thunks/reaction/: reactToMessage, receiveReaction; thunks/seen/: seeMessages, markChatsRead, tellSince, receiveSeen;
thunks/chat/sendChange: how each of them sends what it changed; finishSmaller: a photo or video already in the
chat gets its smaller copy), persistence.ts saves contacts, settings, chats, files
and what is unread as they change. chat/: chatSlice.ts joins messageReducers, editReducers, locationReducers,
fileReducers, unreadReducers (with seeUpTo), seenReducers, pinReducers (changePins, forgetPin) and reactionReducers,
each changing one chat's record (Chat; chatIn), waitingSignals (what of a chat is still to send), with the helpers they
share (track, untrack, pushMessage, linked, unlink, removeMessage, …), timesSettledReducer. thunks/session/: the glue
between a connection and the store (createSession, wirePeer, bindChannel, handleControlMessage, receiveBatch,
receiveChange, batchConfirmed, peerQueue, markersAfterOpen). thunks/time/: startTime, timeChecked, settleTimes.
thunks/pages/: reading more of a chat (readSaved, loadOlder, loadNewer, loadAround, loadMessages, loadShelf: one of its
lists) and the questions about a whole chat (chatPeriods, chatSpan, findDay, partlyLoaded). thunks/chat/showInChat: to a
message from outside its chat (`ui.goingTo`).
