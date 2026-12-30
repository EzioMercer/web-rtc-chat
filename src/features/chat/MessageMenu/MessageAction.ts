// What the message menu offers.
export enum MessageAction {
  // Answer it: the next message we send quotes it.
  Reply,
  // Ours: its words go into the box to change (see canEdit).
  Edit,
  Copy,
  // Ours that hasn't gone out yet: it is removed and never sent.
  DontSend,
  // A file of ours that failed: it goes to the end and is sent again.
  SendAgain,
  // Asks first; it can go from their device too (see deletesForEveryone).
  Delete,
  // A file: opened in a new tab where the browser shows its type, else downloaded (see openFile).
  Open,
  Download,
  // Send it to other contacts as a new message of ours (see forwardMessages).
  Forward,
  // Starts selecting messages with this one, to forward, delete or copy several together (see PickBar).
  Select,
  // Asks first when it can be pinned for everyone too (see pinReach).
  Pin,
  // Asks first when it is in the shared pins: it can go from theirs too.
  Unpin,
  // One pinned on this device only goes to the shared pins too.
  PinEveryone,
  // A voice or round video message: writes out what is said in it, or takes that text away (see core/speech).
  ShowText,
  RemoveText,
  // A video or sound whose captions are written out (they are turned on in its player).
  RemoveCaptions,
}
