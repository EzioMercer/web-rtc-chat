// The lists a chat's messages are sorted into for quick access (a contact's page: media, files, voice, links); see
// shelfOf. Written out: a saved index may keep them one day (when chats are read in pages), so never change a value;
// add new ones at the end.
export enum Shelf {
  // Pictures and videos sent as files.
  Media = 0,
  // Any other file.
  Files = 1,
  // Voice and round video messages recorded in the app.
  Voice = 2,
  // Texts with a link in them.
  Links = 3,
}
