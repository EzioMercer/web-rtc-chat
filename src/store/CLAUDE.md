# store

Redux: one folder per slice (app, contacts, sessions, chat, call, invites, manual, ui, settings, profile, backup,
theme, speech: what writes speech out has here and is doing), thunks/<area>/ for everything with side effects (thunks/pin/: pinMessage, unpinMessage, receivePin;
thunks/reaction/: reactToMessage, receiveReaction; thunks/seen/: seeMessages, markChatsRead, tellSince, receiveSeen,
stopTelling; thunks/privacy/: setEveryoneMay, setExceptions, both through changeWhoMay; privacy/: contactMay,
everyoneMay;
thunks/chat/sendChange: how each of them sends what it changed; finishSmaller: a photo or video already in the
chat gets its smaller copy), persistence.ts saves contacts, settings, chats, files
and what is unread as they change. chat/: chatSlice.ts joins messageReducers, editReducers, locationReducers,
fileReducers, unreadReducers (with seeUpTo), seenReducers, pinReducers (changePins, forgetPin) and reactionReducers,
each changing one chat's record (Chat; chatIn), waitingSignals (what of a chat is still to send), with the helpers they
share (track, untrack, pushMessage, linked, unlink, removeMessage, …), timesSettledReducer. thunks/session/: the glue
between a connection and the store (createSession, wirePeer, bindChannel, handleControlMessage, receiveBatch,
receiveChange, batchConfirmed, peerQueue, markersAfterOpen). thunks/time/: startTime, timeChecked, settleTimes.
thunks/pages/: reading more of a chat (readSaved, loadOlder, loadNewer, loadAround, loadMessages; one of its
lists: loadShelfOlder, loadShelfNewer, loadShelfUntil, a month gone to) and the questions about a whole chat, or one of
its lists (chatPeriods, chatSpan), findDay, partlyLoaded. thunks/chat/showInChat: to a
message from outside its chat, a search's or a contact page's (`ui.goal`). thunks/search/: searchMessages (all chats),
searchChat (one), showFound. thunks/speech/: see .claude/rules/speech.md.
