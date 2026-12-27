# features/contacts

AddContactDialog (invite / join), ContactList (the chat list, with the archived contacts' view: chatList's order),
NotesRow (Notes, always the first row), ArchivedRow, ContactRow (a tap opens; held with a finger, Ctrl- or Cmd-clicked,
or its menu's Select: ticked), ContactMenu (Select, then contactActions), ChatPickBar (in the sidebar header's place
while chats are selected, `ui.chatPicking`: Mark as read, Archive, Delete chat as buttons, the rest in its menu),
ContactActions (contactActions: what one chat or several offer; useContactActions: doing them, asking first through
RemoveChatDialog, BlockDialog, DeleteContactDialog, RenameDialog, SnoozeDialog, each for one or several), UnreadBadge
(a row's count or dot), SnoozeMark (a snoozed row's bell; useSnoozeText: until when), ContactDialog (a contact's own page,
`ui.contactPage`: a card with what they told us, then ContactShelf in tabs; contactActions in ContactMenu beside the X),
ContactShelf (a list of our chat with them, Media, Files, Voice or Links: useShelf reads it page by page, ShelfLine is
one line, MediaGrid the photos and videos, a MediaTile each with its small picture, useThumb), SafetyPanel,
ContactsDialog (everyone A to Z with a search: matchesContact), ContactTicks (contacts to tick, with the search: Forward
and Privacy's Except), dialogs
