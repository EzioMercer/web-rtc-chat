// The lists a chat's messages are sorted into for quick access (a contact's page: media, files, voice, links); see
// shelvesOf. Saved with each message (see MessageRow.shelves): never change a value, add new ones at the end.
export enum Shelf {
  // Pictures and videos sent as files.
  Media = 0,
  // Any other file.
  Files = 1,
  // Voice and round video messages recorded in the app.
  Voice = 2,
  // Texts and captions with a link in them.
  Links = 3,
}
