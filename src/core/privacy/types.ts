// What our contacts may see of us or do here, each a choice for everyone (My contacts or Nobody) that single contacts
// can be an exception to (Settings → Privacy; see isAllowed). Saved: never change a value, add new ones at the end.
export enum Permission {
  // Seeing a part of our profile (see ProfilePart).
  Picture = 0,
  // The first and last name together.
  Name = 1,
  Mood = 2,
  Phone = 3,
  About = 4,
  Birthday = 5,
  // Being told which of their messages we have seen (see SeenSignal).
  ReadMarks = 6,
  // Deleting our messages from this device too (their Delete for everyone; see LetDeleteSignal).
  DeleteOurs = 7,
}
