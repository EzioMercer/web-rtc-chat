# features/later

The windows a start doesn't need, and what searching shows (SearchResults, FindBar): windows.ts lists them (one file in the build), laterWindows.ts loads it once the first
screen shows and the browser rests (App.tsx). Open one through `ui/LaterWindow`, never by importing it from what a start
shows: that would put it back into the first download (`npm run build` prints the files' sizes: `index-…js` is the first
download, `windows-…js` these). What comes by itself stays in the first download, so it never waits: a call (CallPanel,
CallBanner), someone who used our invite (RequestDialog, ReceivedInviteDialog), a question about a message (ConfirmDialog).
