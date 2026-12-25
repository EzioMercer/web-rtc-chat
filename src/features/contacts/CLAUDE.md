# features/contacts

AddContactDialog (invite / join), ContactList (the chat list, with the archived contacts' view: chatList's order),
NotesRow (Notes, always the first row), ArchivedRow, ContactRow (a tap opens; held with a finger, Ctrl- or Cmd-clicked,
or its menu's Select: ticked), ContactMenu (Select, then contactActions), ChatPickBar (in the sidebar header's place
while chats are selected, `ui.chatPicking`: Mark as read, Archive, Delete chat as buttons, the rest in its menu),
ContactActions (contactActions: what one chat or several offer; useContactActions: doing them, asking first through
RemoveChatDialog, BlockDialog, DeleteContactDialog, RenameDialog, SnoozeDialog, each for one or several), UnreadBadge
(a row's count or dot), SnoozeMark (a snoozed row's bell, saying until when), ContactDialog (a contact's own page,
`ui.contactPage`: what they told us, then contactActions), SafetyPanel, ContactsDialog (everyone A to Z with a
search: matchesContact), ContactTicks (contacts to tick, with the search: Forward and Privacy's Except), dialogs
